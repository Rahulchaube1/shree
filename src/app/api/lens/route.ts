import { z } from 'zod';
import { gatewayToken } from '@/lib/qknowAi';
import {
  detectCodeOrError,
  extractEntitiesFromText,
  LENS_LANGUAGES,
  trySolveMathExpression,
} from '@/lib/lens';

export const runtime = 'nodejs';
export const maxDuration = 30;

const requestSchema = z.object({
  action: z.enum(['translate', 'analyze']),
  mode: z
    .enum(['translate', 'search', 'text', 'math', 'shopping', 'code', 'colors'])
    .default('search'),
  text: z.string().max(12000).optional().default(''),
  lines: z.array(z.string().max(400)).max(45).optional().default([]),
  sourceLang: z.string().max(16).optional().default('auto'),
  targetLang: z.string().max(16).optional().default('en'),
  imageDataUrl: z
    .string()
    .max(5_500_000)
    .refine(
      (v) => !v || /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
      'Invalid image data URL',
    )
    .optional(),
  barcode: z.string().max(300).optional(),
});

async function translateLiveGtx(
  text: string,
  sourceLang: string,
  targetLang: string,
): Promise<{ translated: string; detectedLang: string } | null> {
  const clean = text.trim();
  if (!clean) return { translated: '', detectedLang: sourceLang };
  try {
    const url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=' +
      encodeURIComponent(sourceLang || 'auto') +
      '&tl=' +
      encodeURIComponent(targetLang || 'en') +
      '&q=' +
      encodeURIComponent(clean.slice(0, 4500));
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const segments = Array.isArray(data?.[0]) ? data[0] : [];
    const translated = segments
      .map((seg: unknown) => (Array.isArray(seg) ? String(seg[0] || '') : ''))
      .join('');
    const detectedLang = typeof data?.[2] === 'string' ? data[2] : sourceLang;
    return { translated: translated.trim(), detectedLang };
  } catch {
    return null;
  }
}

async function callVisionAi(
  prompt: string,
  imageDataUrl?: string,
): Promise<string | null> {
  const direct = process.env.OPENAI_API_KEY;
  const token = direct || (await gatewayToken());
  if (!token) return null;

  const userContent: unknown = imageDataUrl
    ? [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ]
    : prompt;

  try {
    const res = await fetch(
      direct
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://ai-gateway.vercel.sh/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({
          model: direct
            ? 'gpt-4o-mini'
            : process.env.QKNOW_CHAT_MODEL || 'google/gemini-2.5-flash',
          messages: [
            {
              role: 'system',
              content:
                'You are Qknows Lens, an accurate visual intelligence, OCR, translation, math, shopping, and developer analysis engine. Always reply in strict valid JSON without markdown code fences.',
            },
            { role: 'user', content: userContent },
          ],
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(22000),
        cache: 'no-store',
      },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch {
    return null;
  }
}

function parseJsonSafe(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  const stripped = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(stripped);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: Request) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: 'Invalid Qknows Lens request payload.' },
      { status: 400 },
    );
  }

  const { action, mode, text, lines, sourceLang, targetLang, imageDataUrl, barcode } =
    parsed.data;
  const targetLangMeta =
    LENS_LANGUAGES.find((l) => l.code === targetLang) || LENS_LANGUAGES[0];

  if (action === 'translate') {
    let workingText = text.trim();
    let workingLines = lines.map((l) => l.trim()).filter(Boolean);
    let engine: 'live-translate' | 'vision-ai' = 'live-translate';

    // If image was sent with little/no OCR text (e.g. handwriting or non-Latin scripts), try multimodal vision OCR + translate
    if (!workingText && imageDataUrl) {
      const visionRaw = await callVisionAi(
        `Extract all visible text from this image accurately in its original language, and translate it naturally into ${targetLangMeta.name} (${targetLangMeta.code}). Return JSON: {"detectedLang":"iso code","extractedText":"original text","translatedText":"translated text","lineTranslations":["line1","line2"]}`,
        imageDataUrl,
      );
      const vision = parseJsonSafe(visionRaw);
      if (vision && typeof vision.translatedText === 'string') {
        return Response.json(
          {
            engine: 'vision-ai',
            detectedLang: String(vision.detectedLang || sourceLang),
            extractedText: String(vision.extractedText || ''),
            translatedText: String(vision.translatedText || ''),
            translatedLines: Array.isArray(vision.lineTranslations)
              ? vision.lineTranslations.map(String)
              : String(vision.translatedText || '')
                  .split('\n')
                  .filter(Boolean),
          },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
    }

    if (!workingText && workingLines.length) {
      workingText = workingLines.join('\n');
    }
    if (!workingText) {
      return Response.json(
        {
          engine,
          detectedLang: sourceLang,
          extractedText: '',
          translatedText: '',
          translatedLines: [],
          notice: 'No text detected yet. Point at clearer text or crop the text area.',
        },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }

    // Batch translate lines with a resilient marker so AR overlays line up 1-to-1
    let translatedLines: string[] = [];
    let translatedText = '';
    let detectedLang = sourceLang;

    if (workingLines.length > 0) {
      const joined = workingLines.join('\n');
      const gtx = await translateLiveGtx(joined, sourceLang, targetLangMeta.code);
      if (gtx) {
        translatedText = gtx.translated;
        detectedLang = gtx.detectedLang;
        const split = gtx.translated.split('\n').map((s) => s.trim());
        translatedLines = workingLines.map((_, idx) => split[idx] || '');
      }
    } else {
      const gtx = await translateLiveGtx(workingText, sourceLang, targetLangMeta.code);
      if (gtx) {
        translatedText = gtx.translated;
        detectedLang = gtx.detectedLang;
        translatedLines = gtx.translated.split('\n').filter(Boolean);
      }
    }

    // Fallback to Vision/Text LLM if public translator failed
    if (!translatedText) {
      const aiRaw = await callVisionAi(
        `Translate this text into ${targetLangMeta.name} (${targetLangMeta.code}). Return JSON: {"detectedLang":"iso","translatedText":"...","lineTranslations":[...]}:\n\n${workingText}`,
        imageDataUrl,
      );
      const ai = parseJsonSafe(aiRaw);
      if (ai && typeof ai.translatedText === 'string') {
        engine = 'vision-ai';
        translatedText = String(ai.translatedText);
        detectedLang = String(ai.detectedLang || sourceLang);
        translatedLines = Array.isArray(ai.lineTranslations)
          ? ai.lineTranslations.map(String)
          : translatedText.split('\n');
      }
    }

    return Response.json(
      {
        engine,
        detectedLang,
        extractedText: workingText,
        translatedText:
          translatedText ||
          'Translation service temporarily unreachable. Copy the extracted text or send to Qknows Chat.',
        translatedLines,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // action === 'analyze'
  const entities = extractEntitiesFromText(text);
  const localMath = trySolveMathExpression(text);
  const codeInfo = detectCodeOrError(text);

  const modeInstructions: Record<string, string> = {
    search:
      'Identify the main object, landmark, plant, product, document, diagram, or scene in this image. Give accurate facts, key details, and 3 crisp web search queries.',
    math:
      'Read any math equation, formula, or homework problem in this image. Solve it accurately step-by-step and state the final answer clearly.',
    shopping:
      'Identify the product, brand, model, or packaging in this image, list visible specs/ingredients, and suggest price-comparison and safety-check search queries.',
    code:
      'Transcribe any code, UI, or terminal error in this image, identify the language/framework, diagnose any error, and suggest a fix.',
    text:
      'Extract and organize the text, headings, and key structured data (names, dates, totals, emails, links) from this image.',
    translate:
      `Extract all text from this image and translate it cleanly into ${targetLangMeta.name}.`,
    colors:
      'Describe the visual style, typography, and design aesthetic of this image.',
  };

  const visionPrompt = [
    modeInstructions[mode] || modeInstructions.search,
    text ? `Local OCR hint:\n${text.slice(0, 1500)}` : '',
    barcode ? `Detected barcode/QR value: ${barcode}` : '',
    'Return strict JSON with keys: {"subject":"short title","category":"Object|Product|Document|Landmark|Plant/Animal|Math|Code|Food|Text","summary":"2-3 clear sentences","details":["bullet 1","bullet 2","bullet 3"],"extractedText":"any text seen in image","mathSteps":["step 1","step 2"],"finalAnswer":"if math mode","searchQueries":["query 1","query 2","query 3"],"sectorSlug":"optional matching Qknows sector slug like health|technology|business|science|shopping|food|automotive|travel|developer|academic"}',
  ]
    .filter(Boolean)
    .join('\n\n');

  const visionRaw = imageDataUrl ? await callVisionAi(visionPrompt, imageDataUrl) : null;
  const vision = parseJsonSafe(visionRaw);

  if (vision) {
    const mergedText = String(vision.extractedText || text || '').trim();
    const mergedEntities = extractEntitiesFromText(mergedText);
    return Response.json(
      {
        engine: 'vision-ai',
        subject: String(vision.subject || 'Visual analysis'),
        category: String(vision.category || mode),
        summary: String(vision.summary || ''),
        details: Array.isArray(vision.details)
          ? vision.details.map(String).slice(0, 6)
          : [],
        extractedText: mergedText,
        mathSolution:
          vision.finalAnswer || localMath
            ? {
                expression: localMath?.expression || String(vision.subject || ''),
                result: String(vision.finalAnswer || localMath?.result || ''),
                steps: Array.isArray(vision.mathSteps)
                  ? vision.mathSteps.map(String)
                  : [],
              }
            : null,
        searchQueries: Array.isArray(vision.searchQueries)
          ? vision.searchQueries.map(String).slice(0, 4)
          : [],
        sectorSlug:
          typeof vision.sectorSlug === 'string' ? vision.sectorSlug : undefined,
        entities: mergedEntities,
        codeInfo: mode === 'code' ? detectCodeOrError(mergedText) : undefined,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // Deterministic local fallback when no Vision LLM API key is configured
  const firstLine =
    text
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length >= 3) || '';
  const fallbackSubject =
    barcode
      ? `Scanned Code · ${barcode.slice(0, 48)}`
      : localMath
        ? `${localMath.expression} = ${localMath.result}`
        : firstLine.slice(0, 80) || 'Captured Visual Frame';

  const fallbackQueries = [
    barcode || firstLine.slice(0, 80),
    mode === 'shopping' && firstLine ? `${firstLine.slice(0, 60)} price reviews recall` : '',
    mode === 'code' && codeInfo.errorHeadline ? `${codeInfo.language} ${codeInfo.errorHeadline} fix` : '',
  ].filter(Boolean);

  return Response.json(
    {
      engine: 'local-ocr',
      subject: fallbackSubject,
      category:
        mode === 'math' && localMath
          ? 'Math'
          : mode === 'code'
            ? codeInfo.language
            : barcode
              ? 'Barcode / QR'
              : 'Local OCR & Visual Scan',
      summary: localMath
        ? `Solved locally via math engine: ${localMath.normalized} = ${localMath.result}. Click "Ask Qknows" for a full step-by-step derivation.`
        : text.trim()
          ? `Recognized ${text.trim().split(/\s+/).length} words and ${entities.length} actionable entities directly on-device. Send to Qknows Search for grounded web synthesis.`
          : 'Image captured cleanly. Crop a text region, inspect the live color palette, scan QR/barcodes, or configure a Vision model key for deep visual object recognition.',
      details: [
        ...(localMath ? [`Computed result: ${localMath.result}`] : []),
        ...(codeInfo.hasError ? [`Detected error: ${codeInfo.errorHeadline}`] : []),
        ...(barcode ? [`Decoded QR/Barcode: ${barcode}`] : []),
        ...entities.slice(0, 3).map((e) => `${e.label}: ${e.value}`),
      ],
      extractedText: text.trim(),
      mathSolution: localMath
        ? {
            expression: localMath.expression,
            result: localMath.result,
            steps: [`Normalized expression: ${localMath.normalized}`, `Evaluated value: ${localMath.result}`],
          }
        : null,
      searchQueries: fallbackQueries,
      entities,
      codeInfo: mode === 'code' ? codeInfo : undefined,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
