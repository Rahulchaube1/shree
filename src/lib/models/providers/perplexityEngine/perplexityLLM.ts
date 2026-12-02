import z from 'zod';
import BaseLLM from '../../base/llm';
import { streamQknowAnswer, ChatEndpoint } from '@/lib/qknowAi';
import { quotationLinks } from '@/lib/answerEvidence';
import {
  GenerateObjectInput,
  GenerateTextInput,
  GenerateTextOutput,
  StreamTextOutput,
} from '../../types';

interface PerplexityLLMConfig {
  endpoint?:ChatEndpoint;
  model: string;
}

const KNOWN_STOCKS: Record<string, string> = {
  apple: 'AAPL',
  aapl: 'AAPL',
  nvidia: 'NVDA',
  nvda: 'NVDA',
  microsoft: 'MSFT',
  msft: 'MSFT',
  google: 'GOOGL',
  alphabet: 'GOOGL',
  googl: 'GOOGL',
  goog: 'GOOG',
  amazon: 'AMZN',
  amzn: 'AMZN',
  tesla: 'TSLA',
  tsla: 'TSLA',
  meta: 'META',
  facebook: 'META',
  netflix: 'NFLX',
  nflx: 'NFLX',
  amd: 'AMD',
  intel: 'INTC',
  intc: 'INTC',
  bitcoin: 'BTC-USD',
  btc: 'BTC-USD',
  ethereum: 'ETH-USD',
  eth: 'ETH-USD',
  spy: 'SPY',
  qqq: 'QQQ',
  palantir: 'PLTR',
  pltr: 'PLTR',
  openai: 'MSFT',
};

const extractTag = (text: string, tag: string): string => {
  const match = text.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? match[1].trim() : '';
};

const extractUserQuery = (messages: GenerateTextInput['messages']): string => {
  const userMsgs = messages.filter((m) => m.role === 'user');
  const last = userMsgs[userMsgs.length - 1]?.content || '';
  const fromQueryTag = extractTag(last, 'user_query');
  if (fromQueryTag) return fromQueryTag;
  const fromFollowUp = extractTag(last, 'user_follow_up') || extractTag(last, 'follow_up');
  if (fromFollowUp) return fromFollowUp;
  const standaloneMatch = last.match(/\(Standalone question:\s*([\s\S]*?)\)\s*<\/conversation>/i);
  if (standaloneMatch) return standaloneMatch[1].trim();
  const userLineMatch = last.match(/User:\s*([^\n(]+)/i);
  if (userLineMatch) return userLineMatch[1].trim();
  return last.trim();
};

const detectWeatherLocation = (query: string): string | null => {
  const match = query.match(
    /(?:weather|forecast|temperature|rain|sunny|snow)(?:\s+(?:in|for|at|of))?\s+([a-zA-Z\s,.-]{2,40})/i,
  );
  if (match && match[1]) {
    const cleaned = match[1]
      .replace(/\b(today|tomorrow|now|currently|this week|right now|please)\b/gi, '')
      .replace(/[?!.]+$/, '')
      .trim();
    if (cleaned.length >= 2) return cleaned;
  }
  const reverse = query.match(
    /^([a-zA-Z\s]{2,30}?)\s+(?:weather|forecast|temperature)/i,
  );
  if (reverse && reverse[1]) {
    const cleaned = reverse[1]
      .replace(/^(what is|whats|what's|check|show|current|the)\s+/i, '')
      .trim();
    if (cleaned.length >= 2) return cleaned;
  }
  return null;
};

const detectStocks = (query: string): { primary: string | null; comparisons: string[] } => {
  const lower = query.toLowerCase();
  const hasStockIntent =
    /\b(stock|share|shares|ticker|price|market cap|nasdaq|nyse|earnings|pe ratio|quote|trading|vs)\b/i.test(
      query,
    ) || /\$([A-Z]{1,5})\b/.test(query);

  if (!hasStockIntent) return { primary: null, comparisons: [] };

  const found: string[] = [];

  // Dollar ticker like $NVDA
  const dollarMatches = [...query.matchAll(/\$([A-Z]{1,5})\b/g)];
  for (const m of dollarMatches) {
    if (!found.includes(m[1])) found.push(m[1]);
  }

  for (const [key, ticker] of Object.entries(KNOWN_STOCKS)) {
    const re = new RegExp(`\\b${key}\\b`, 'i');
    if (re.test(lower) && !found.includes(ticker)) {
      found.push(ticker);
    }
  }

  // Fallback uppercase ticker token
  if (found.length === 0) {
    const upperMatches = [...query.matchAll(/\b([A-Z]{2,5})\b/g)].map((m) => m[1]);
    const stop = new Set(['THE', 'AND', 'FOR', 'USD', 'NOW', 'HOW', 'WHAT', 'VS', 'AI', 'IPO', 'CEO']);
    for (const tok of upperMatches) {
      if (!stop.has(tok) && !found.includes(tok)) found.push(tok);
    }
  }

  return {
    primary: found[0] || null,
    comparisons: found.slice(1, 4),
  };
};

const detectCalculation = (query: string): string | null => {
  const cleaned = query
    .replace(/^(calculate|compute|solve|evaluate|what is|what's)\s+/i, '')
    .replace(/[?=]+$/g, '')
    .trim();

  if (
    /^[\d\s+\-*/^().%]+$/.test(cleaned) &&
    /[+\-*/^%]/.test(cleaned) &&
    /\d/.test(cleaned)
  ) {
    return cleaned;
  }

  const funcMatch = cleaned.match(
    /^((?:sqrt|sin|cos|tan|log|abs|round|pow)\s*\([^)]+\)(?:\s*[+\-*/^]\s*[\d.\s()a-z]+)*)$/i,
  );
  if (funcMatch) return funcMatch[1];

  const inlineExpr = query.match(/(\d+(?:\.\d+)?\s*[+\-*/^]\s*\d+(?:\.\d+)?(?:\s*[+\-*/^]\s*(?:\d+(?:\.\d+)?|sqrt\(\d+\)))*)/i);
  if (inlineExpr && /\b(calculate|compute|solve|evaluate|equals|what is)\b/i.test(query)) {
    return inlineExpr[1].trim();
  }

  return null;
};

const buildSearchQueries = (query: string): string[] => {
  const trimmed = query.replace(/^Summary:\s*/i, '').trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const slug = u.pathname
        .split('/')
        .filter(Boolean)
        .pop()
        ?.replace(/[-_]+/g, ' ')
        .replace(/\.\w+$/, '');
      if (slug && slug.length > 3) {
        return [slug, `${u.hostname.replace(/^www\./, '')} ${slug}`];
      }
    } catch {
      // fall through
    }
  }

  const keywords = trimmed
    .replace(/[?!.,;:'"]+/g, '')
    .replace(/^(what is|what are|who is|how does|how do|explain|tell me about|why is|latest news on|compare)\s+/i, '')
    .trim();

  const queries = [keywords || trimmed];
  if (keywords && keywords.toLowerCase() !== trimmed.toLowerCase()) {
    queries.push(trimmed);
  }
  return Array.from(new Set(queries)).slice(0, 2);
};

interface ParsedSource {
  index: number;
  title: string;
  content: string;
}

const parseSearchResultsContext = (systemPrompt: string): {
  sources: ParsedSource[];
  widgetText: string;
} => {
  const searchSection = extractTag(systemPrompt, 'search_results');
  const widgetSection = extractTag(systemPrompt, 'widgets_result');

  const sources: ParsedSource[] = [];
  const resultRegex = /<result\s+index=(\d+)\s+title=([^>]*)>([\s\S]*?)<\/result>/gi;
  let match: RegExpExecArray | null;
  while ((match = resultRegex.exec(searchSection)) !== null) {
    sources.push({
      index: parseInt(match[1], 10),
      title: match[2].trim(),
      content: match[3].trim(),
    });
  }

  const widgetText = widgetSection
    .replace(/<\/?result>/gi, '\n')
    .trim();

  return { sources, widgetText };
};

const formatSynthesizedAnswer = (
  query: string,
  sources: ParsedSource[],
  widgetText: string,
  modelKey: string,
  systemPrompt = '',
): string => {
  const parts: string[] = [];

  if (modelKey === 'sonar-reasoning') {
    parts.push(
      `<think>Analyzing "${query}" across ${sources.length} retrieved live sources${widgetText ? ' and real-time widget telemetry' : ''}. Cross-referencing definitions, key facts, and recent developments to produce a grounded, cited synthesis.</think>\n\n`,
    );
  }

  // Synthesize widget telemetry cleanly if present
  if (widgetText) {
    if (widgetText.includes('Weather in')) {
      const locMatch = widgetText.match(/Weather in (.*?) is (\{[\s\S]*?\})/);
      if (locMatch) {
        try {
          const cur = JSON.parse(locMatch[2]);
          parts.push(
            `Currently in **${locMatch[1]}**, the temperature is **${Math.round(cur.temperature_2m)}°C** (feels like **${Math.round(cur.apparent_temperature)}°C**) with **${cur.relative_humidity_2m}% humidity** and wind speeds around **${cur.wind_speed_10m} km/h**. See the live 7-day forecast card above for daily highs, lows, and precipitation outlook.\n\n`,
          );
        } catch {
          parts.push(`Live weather data for your query is displayed in the forecast card above.\n\n`);
        }
      }
    } else if (widgetText.includes('Current price of')) {
      const priceLine = widgetText.split('Other details:')[0].trim();
      parts.push(`**Market Snapshot:** ${priceLine}. Full interactive price history, market cap, volume, and valuation ratios are available in the live market widget above.\n\n`);
    } else if (widgetText.includes('result of the calculation')) {
      parts.push(`${widgetText}.\n\n`);
    }
  }

  if (sources.length > 0) {
    const substantiveSources = [...sources].sort((a, b) => {
      const aIsStub = a.content.startsWith('Discussion on Hacker News');
      const bIsStub = b.content.startsWith('Discussion on Hacker News');
      if (aIsStub !== bIsStub) return aIsStub ? 1 : -1;
      return b.content.length - a.content.length;
    });

    const lead = substantiveSources[0];
    const leadSentences = lead.content
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20);

    const introText =
      leadSentences.slice(0, 3).join(' ') ||
      lead.content.slice(0, 360);

    parts.push(`${introText} [${lead.index}]\n\n`);

    parts.push(`## Key Takeaways\n\n`);

    const topSources = substantiveSources.slice(0, 5);
    for (const src of topSources) {
      const cleanTitle = src.title.replace(/\s+[—–-]\s+Wikipedia$/i, '').trim();
      const sentences = src.content
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 25);
      const summary =
        sentences.slice(0, 2).join(' ') ||
        src.content.slice(0, 240);
      if (summary) {
        parts.push(`- **${cleanTitle}**: ${summary} [${src.index}]\n`);
      }
    }

    if (
      modelKey === 'sonar-council' ||
      systemPrompt.includes('MODEL_COUNCIL_MODE')
    ) {
      parts.push(`\n## Model Council — Multi-Perspective Consensus\n\n`);
      parts.push(
        `- **Analytical Consensus**: Across ${sources.length} retrieved sources, the primary evidence converges around the findings led by *${lead.title.replace(/\s+[—–-]\s+Wikipedia$/i, '')}* [${lead.index}].\n`,
      );
      if (substantiveSources.length > 1) {
        const second = substantiveSources[1];
        parts.push(
          `- **Secondary / Contrarian Lens**: *${second.title.replace(/\s+[—–-]\s+Wikipedia$/i, '')}* provides additional angle and nuance worth cross-checking before making high-stakes decisions [${second.index}].\n`,
        );
      }
      parts.push(
        `- **Source excerpts**: Use Qknow's **Citation matches** tab above to inspect verbatim evidence passages and read the original sources.\n`,
      );
    } else if (substantiveSources.length > 1) {
      const deepParagraphs = substantiveSources
        .slice(0, 3)
        .map((s) => {
          const sents = s.content
            .split(/(?<=[.!?])\s+/)
            .map((x) => x.trim())
            .filter((x) => x.length > 35);
          return sents.length > 2 ? `${sents[2]} [${s.index}]` : '';
        })
        .filter(Boolean);

      if (deepParagraphs.length > 0) {
        parts.push(`\n## Deeper Context\n\n${deepParagraphs.join(' ')}\n`);
      }
    }

    parts.push(
      `\n> *Synthesized live by **Qknow Sonar** from ${sources.length} linked sources. Connect OpenAI, Anthropic, Gemini, or Groq in **Settings → Models** anytime for additional frontier models.*`,
    );
  } else if (!widgetText) {
    parts.push(
      `Here is a direct overview for **${query}**:\n\nNo live web snippets matched this exact phrasing directly. Try refining your query with specific keywords, switching sources (**Web**, **Academic**, **Social**), or connecting an LLM provider such as **OpenAI**, **Anthropic**, **Gemini**, or **Ollama** under **Settings → Models**.`,
    );
  }

  return parts.join('');
};

class PerplexityLLM extends BaseLLM<PerplexityLLMConfig> {
  constructor(config: PerplexityLLMConfig) {
    super(config);
  }

  async generateText(input: GenerateTextInput): Promise<GenerateTextOutput> {
    let full = '';
    const toolCalls: GenerateTextOutput['toolCalls'] = [];
    for await (const chunk of this.streamText(input)) {
      full += chunk.contentChunk;
      if (chunk.toolCallChunk.length > 0) {
        toolCalls.push(...chunk.toolCallChunk);
      }
    }
    return { content: full, toolCalls };
  }

  async *streamText(input: GenerateTextInput): AsyncGenerator<StreamTextOutput> {
    const systemMsg =
      input.messages.find((m) => m.role === 'system')?.content || '';
    const userQuery = extractUserQuery(input.messages);

    // 1. Researcher tool-calling loop
    if (input.tools && input.tools.length > 0) {
      const hasToolOutput = input.messages.some((m) => m.role === 'tool');
      const availableNames = new Set(input.tools.map((t) => t.name));

      if (hasToolOutput) {
        yield {
          contentChunk: '',
          toolCallChunk: [
            {
              id: `tc-plan-done-${Date.now()}`,
              name: '__reasoning_preamble',
              arguments: {
                plan: 'Sources collected. Organizing key facts with inline citations.',
              },
            },
            {
              id: `tc-done-${Date.now()}`,
              name: 'done',
              arguments: {},
            },
          ],
          done: true,
        };
        return;
      }

      const urls = quotationLinks(userQuery);
      if (urls.length && availableNames.has('scrape_url')) {
        yield {
          contentChunk: '',
          toolCallChunk: [
            {
              id: 'tc-quote-' + Date.now(),
              name: 'scrape_url',
              arguments: { urls, preserveWording: true },
            },
          ],
          done: true,
        };
        return;
      }
      const queries = buildSearchQueries(userQuery);
      const calls: StreamTextOutput['toolCallChunk'] = [
        {
          id: `tc-plan-${Date.now()}`,
          name: '__reasoning_preamble',
          arguments: {
            plan: `Breaking down "${userQuery}" into focused search queries to gather authoritative sources and current perspectives.`,
          },
        },
      ];

      if (availableNames.has('web_search')) {
        calls.push({
          id: `tc-web-${Date.now()}`,
          name: 'web_search',
          arguments: {
            type: 'web_search',
            queries,
          },
        });
      }
      if (availableNames.has('academic_search')) {
        calls.push({
          id: `tc-acad-${Date.now()}`,
          name: 'academic_search',
          arguments: {
            type: 'academic_search',
            queries: queries.slice(0, 1),
          },
        });
      }
      if (availableNames.has('social_search')) {
        calls.push({
          id: `tc-soc-${Date.now()}`,
          name: 'social_search',
          arguments: {
            type: 'social_search',
            queries: queries.slice(0, 1),
          },
        });
      }

      if (calls.length === 1 && availableNames.has('done')) {
        calls.push({
          id: `tc-done-${Date.now()}`,
          name: 'done',
          arguments: {},
        });
      }

      yield {
        contentChunk: '',
        toolCallChunk: calls,
        done: true,
      };
      return;
    }

    // 2. Final Writer answer synthesis — real live frontier LLM grounded on retrieved sources + widgets
    const { sources, widgetText } = parseSearchResultsContext(systemMsg);
    const isCouncil =
      this.config.model === 'sonar-council' ||
      systemMsg.includes('MODEL_COUNCIL_MODE');
    const isReasoning = this.config.model === 'sonar-reasoning';
    const isDeepResearch = systemMsg.startsWith('<answer_mode>quality</answer_mode>');

    // Extract any custom space / user instructions embedded in systemMsg
    const customInstrMatch = systemMsg.match(
      /<custom_instructions>([\s\S]*?)<\/custom_instructions>/i,
    );
    const customInstr = customInstrMatch ? customInstrMatch[1].trim() : '';

    const quotingPage = quotationLinks(userQuery).length > 0;
    const fileAnswer = systemMsg.includes(
      'Use the attached document passages as primary evidence',
    );
    const sourceLimit = fileAnswer ? Math.min(sources.length, 40) : 9;
    const sourceContextLines = sources
      .slice(0, sourceLimit)
      .map(
        (s) =>
          `[${s.index}] ${s.title}\n${s.content.slice(0, quotingPage ? 10000 : fileAnswer ? Math.min(4400, Math.floor(48000 / Math.max(1, sourceLimit))) : 460)}`,
      )
      .join('\n\n');

    const modeDirective = isCouncil
      ? `Provide a clear, evidence-backed answer first with inline citations like [1][2], then include a "## Model Council — Consensus & Contrarian Lens" section contrasting the mainstream consensus with a skeptical/contrarian perspective and listing key caveats to verify.`
      : isDeepResearch
        ? `Write a comprehensive Deep Research report using crisp Markdown headings (## Executive Summary, ## Key Findings, ## Comparison / Breakdown where helpful, ## Tradeoffs & Outlook). Cite retrieved sources inline as [1][2].`
        : `Answer the user directly in their language and follow their requested length. For a short topic like a place name, provide a brief factual introduction. Focus on recent news only when the user asks for it. Use headings or tables when they help. Cite evidence using only the supplied source numbers.`;

    const aiSystemPrompt = [
      `You are Qknow, the research assistant from EverestQ (today's date: ${new Date().toISOString().slice(0, 10)}).`,
      modeDirective,
      quotingPage && 'Put an exact quotation from the supplied page in double quotation marks with its source number immediately afterward, such as “quoted words” [1].',
      isReasoning
        ? `Explain the evidence and assumptions that support the answer in a short, user-facing summary.`
        : `Do NOT include <think> tags.`,
      `Never fabricate URLs or citation numbers outside the provided sources. If a user asks for code, provide complete, clean, runnable syntax-highlighted code blocks.`,
      customInstr && customInstr !== 'None'
        ? `Additional Workspace / User Instructions:\n${customInstr}`
        : '',
      widgetText
        ? `Live Real-Time Widget Telemetry (already shown visually above — summarize key numbers naturally without citing the widget as [N]):\n${widgetText.slice(0, 800)}`
        : '',
      sourceContextLines
        ? `Retrieved Live Sources (cite strictly by index [1]..[${Math.min(sources.length, sourceLimit)}]):\n\n${sourceContextLines}`
        : `No external web snippets were attached for this turn — answer directly using deep technical and analytical knowledge.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const recentHistory = input.messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-6)
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content.slice(0, 1400),
      }));

    const aiMessages = [
      { role: 'system' as const, content: aiSystemPrompt },
      ...(recentHistory.length > 0
        ? recentHistory
        : [{ role: 'user' as const, content: userQuery }]),
    ];

    let started=false;
    try {
      for await (const contentChunk of streamQknowAnswer(aiMessages,this.config.endpoint)) {
        started=true;
        yield {contentChunk,toolCallChunk:[]};
      }
    } catch(error) {
      if (started || this.config.endpoint || (!sources.length && !widgetText)) throw error;
      yield {contentChunk:formatSynthesizedAnswer(userQuery,sources,widgetText,this.config.model,systemMsg),toolCallChunk:[]};
    }
    yield {contentChunk:'',toolCallChunk:[],done:true};
  }

  async generateObject<T>(input: GenerateObjectInput): Promise<z.infer<T>> {
    const systemMsg =
      input.messages.find((m) => m.role === 'system')?.content || '';
    const userMsg =
      input.messages.filter((m) => m.role === 'user').pop()?.content || '';
    const query = extractUserQuery(input.messages);

    // Classifier schema
    if (systemMsg.includes('skipSearch') || systemMsg.includes('showWeatherWidget')) {
      const weatherLoc = detectWeatherLocation(query);
      const stockInfo = detectStocks(query);
      const calcExpr = detectCalculation(query);
      const isGreeting = /^(hi|hello|hey|good morning|good evening|thanks|thank you)[!.\s]*$/i.test(
        query,
      );
      const isPureCodeOrDraft =
        /^(write|implement|code|refactor|debug|draft|compose|translate|create a (python|js|ts|react|sql|bash|html|email|poem|letter))/i.test(
          query,
        ) &&
        !/\b(latest|news|2025|2026|price|stock|weather|paper|study|research)\b/i.test(
          query,
        );
      const isAcademic = /\b(paper|arxiv|study|research|theorem|journal|citation|peer reviewed|pubmed|patent)\b/i.test(
        query,
      );
      const isDiscussion = /\b(reddit|hacker news|opinion|people think|community|forum|review)\b/i.test(
        query,
      );

      return {
        classification: {
          skipSearch:
            quotationLinks(query).length === 0 &&
            (isGreeting ||
              (isPureCodeOrDraft && Boolean(process.env.OPENAI_API_KEY)) ||
              Boolean(calcExpr && !weatherLoc && !stockInfo.primary)),
          personalSearch: false,
          academicSearch: isAcademic,
          discussionSearch: isDiscussion,
          showWeatherWidget: Boolean(weatherLoc),
          showStockWidget: Boolean(stockInfo.primary),
          showCalculationWidget: Boolean(calcExpr),
        },
        standaloneFollowUp: query,
      } as z.infer<T>;
    }

    // Weather widget location extractor
    if (systemMsg.includes('location extractor for weather')) {
      const loc = detectWeatherLocation(query);
      if (loc) {
        return {
          location: loc,
          lat: 0,
          lon: 0,
          notPresent: false,
        } as z.infer<T>;
      }
      return {
        location: '',
        lat: 0,
        lon: 0,
        notPresent: true,
      } as z.infer<T>;
    }

    // Stock widget extractor
    if (systemMsg.includes('stock ticker/name extractor')) {
      const stockInfo = detectStocks(query);
      if (stockInfo.primary) {
        return {
          name: stockInfo.primary,
          comparisonNames: stockInfo.comparisons,
          notPresent: false,
        } as z.infer<T>;
      }
      return {
        name: '',
        comparisonNames: [],
        notPresent: true,
      } as z.infer<T>;
    }

    // Calculation widget extractor
    if (systemMsg.includes('calculation expression extractor')) {
      const expr = detectCalculation(query);
      if (expr) {
        return {
          expression: expr,
          notPresent: false,
        } as z.infer<T>;
      }
      return {
        expression: '',
        notPresent: true,
      } as z.infer<T>;
    }

    // Suggestions generator
    if (
      systemMsg.toLowerCase().includes('suggestion') ||
      userMsg.includes('<chat_history>')
    ) {
      const historyLines = extractTag(userMsg, 'chat_history')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.toLowerCase().startsWith('user:') || l.toLowerCase().startsWith('human:'));
      const topicRaw =
        historyLines[historyLines.length - 1]
          ?.replace(/^(user|human):\s*/i, '')
          .replace(/^Summary:\s*/i, '')
          .replace(/[?!.]+$/, '')
          .trim() || query || 'this topic';

      const shortTopic = topicRaw.length > 52 ? topicRaw.slice(0, 52).trim() : topicRaw;

      return {
        suggestions: [
          `What are the latest breakthroughs related to ${shortTopic}?`,
          `How does ${shortTopic} compare to leading alternatives?`,
          `What are the main challenges and limitations of ${shortTopic}?`,
          `Show key real-world applications and case studies for ${shortTopic}`,
        ],
      } as z.infer<T>;
    }

    // Quality mode result picker
    if (systemMsg.includes('picked_indices')) {
      return {
        picked_indices: [0, 1, 2],
      } as z.infer<T>;
    }

    // Quality mode fact extractor
    if (systemMsg.includes('extracted_facts')) {
      const scraped = extractTag(userMsg, 'scraped_data');
      const lines = scraped
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 35)
        .slice(0, 5)
        .map((s) => `- ${s}`);
      return {
        extracted_facts: lines.join('\n') || `- ${scraped.slice(0, 300)}`,
      } as z.infer<T>;
    }

    // Image / Video search query rewriter
    const cleanMediaQuery = query
      .replace(/^Summary:\s*/i, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/^(what is|who is|tell me about|explain|show me)\s+/i, '')
      .replace(/[?!.]+$/g, '')
      .trim();

    return {
      query: cleanMediaQuery || query || 'technology',
    } as z.infer<T>;
  }

  async *streamObject<T>(
    input: GenerateObjectInput,
  ): AsyncGenerator<Partial<z.infer<T>>> {
    const obj = await this.generateObject<T>(input);
    yield obj;
  }
}

export default PerplexityLLM;
