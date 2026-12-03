import { Semaphore } from 'async-mutex';
import { classifySourceTrust } from '../../trustScore';
import type { Chunk } from '../../types';
import type { DeepReport, ResearchAssignment } from '../../deepReport';
import type { SearchFilters } from '../../searchNotes';
import type { SearchSources } from './types';
import {
  investigate,
  linkedPages,
  linkedOnly,
  startingQueries,
  type ResearchServices,
} from './investigate';

export type ResearchDecision = (
  stage: 'plan' | 'review',
  context: object,
) => Promise<unknown>;
type Services = ResearchServices & {
  decide?: ResearchDecision;
  update: (run: DeepReport) => void;
};
type QueryPlan = { title: string; question: string };

function stringField(input: unknown, name: string): unknown {
  return input && typeof input === 'object'
    ? (input as Record<string, unknown>)[name]
    : undefined;
}
function searchText(value: unknown) {
  if (typeof value !== 'string' || /(?:https?:\/\/|site:|[<>\n])/i.test(value))
    return '';
  const q = value.trim().replace(/\s+/g, ' ');
  return q.length >= 5 && q.length <= 230 ? q : '';
}
function distinct(value: string[]) {
  return [...new Set(value)];
}

function defaultPlan(question: string): QueryPlan[] {
  const qs = startingQueries(question, true);
  const subject = (qs[0] || question).slice(0, 150).replace(/[.!?]+$/, '');
  return [
    { title: 'Overview', question: subject },
    {
      title: 'Primary evidence',
      question: subject + ' statistics original data documentation',
    },
    {
      title: 'Limitations',
      question: subject + ' constraints limitations independent evaluation',
    },
  ];
}

function share<T>(
  cache: Map<string, Promise<T>>,
  key: string,
  limit: number,
  queue: Semaphore,
  before: number,
  load: () => Promise<T>,
  empty: T,
) {
  const known = cache.get(key);
  if (known) return known;
  if (cache.size >= limit || Date.now() >= before) return;
  const value = queue.runExclusive(() =>
    Date.now() < before ? load() : Promise.resolve(empty),
  );
  cache.set(key, value);
  return value;
}

function mergeRounds(rounds: Chunk[][], limit: number) {
  const merged = new Map<string, Chunk>();
  const longest = Math.max(0, ...rounds.map((rows) => rows.length));
  for (let i = 0; i < longest; i++) {
    for (const rows of rounds) {
      const source = rows[i];
      if (!source) continue;
      const url = source.metadata.url;
      const prior = merged.get(url);
      if (
        prior &&
        !prior.metadata.sourcePassage &&
        source.metadata.sourcePassage
      )
        merged.set(url, source);
      else if (!prior && merged.size < limit) merged.set(url, source);
    }
  }
  return [...merged.values()];
}

function nextLookup(subject: string, task: ResearchAssignment, first: Chunk[]) {
  const base = subject.slice(0, 105).replace(/[.!?]+$/, '');
  const lead = first.find((s) => s.metadata.sourcePassage) || first[0];
  if (!lead)
    return (
      base +
      ' ' +
      ({
        overview: 'background report',
        evidence: 'published research',
        limits: 'review evidence gaps',
      }[task.id] || 'official research')
    ).slice(0, 225);
  const text = String(lead.metadata.sourcePassage || lead.metadata.title || '');
  const excluded = new Set(
    (subject + ' ' + task.question).toLowerCase().match(/[\p{L}\p{N}-]+/gu),
  );
  const words = (text.match(/\b[\p{L}][\p{L}\p{N}-]{4,}\b/gu) || []).filter(
    (w) =>
      !excluded.has(w.toLowerCase()) &&
      !/^(?:these|their|there|which|where|about|after|before|would|other|those|within|study|should|article|copyright|looking|found|between|provides|using)$/i.test(
        w,
      ),
  );
  const addition = distinct(words).slice(0, 3).join(' ');
  return (
    base +
    ' ' +
    addition +
    ' ' +
    ({ overview: 'context', evidence: 'methodology', limits: 'limitations' }[
      task.id
    ] || 'evidence')
  ).slice(0, 225);
}

export function chooseExcerpt(
  rows: Chunk[],
  review?: unknown,
): ResearchAssignment['excerpt'] {
  const number = stringField(review, 'source'),
    quote = stringField(review, 'quote');
  if (
    typeof number === 'number' &&
    Number.isInteger(number) &&
    typeof quote === 'string'
  ) {
    const row = rows[number - 1];
    const clean = quote.replace(/\s+/g, ' ').trim();
    const actual = String(
      row?.metadata.sourcePassage || row?.content || '',
    ).replace(/\s+/g, ' ');
    if (
      row &&
      clean.length >= 28 &&
      clean.length <= 520 &&
      actual.includes(clean)
    )
      return {
        url: row.metadata.url,
        text: clean,
        original: !!row.metadata.sourcePassage,
      };
  }
  const best = rows.find((s) => s.metadata.sourcePassage) || rows[0];
  if (!best) return;
  const text = String(best.metadata.sourcePassage || best.content)
    .replace(/\s+/g, ' ')
    .trim();
  const slice = text.slice(0, 500);
  const boundary = slice.lastIndexOf(' ');
  return {
    url: best.metadata.url,
    text:
      text.length > 500
        ? slice.match(/^.{60,}[.!?。！？](?=\s|$)/u)?.[0] ||
          (boundary > 0 ? slice.slice(0, boundary) : slice)
        : slice,
    original: !!best.metadata.sourcePassage,
  };
}

export async function runDeepResearch(
  question: string,
  channels: SearchSources[],
  filters: SearchFilters,
  io: Services,
) {
  const stamp = () => (io.now?.() || new Date()).toISOString();
  const until = Date.now() + 82000;
  const onlyLinks = linkedOnly(question);
  const links = linkedPages(question);
  const subject =
    question.replace(/https?:\/\/\S+/gi, ' ').trim() ||
    'Read the specified pages';
  const run: DeepReport = {
    phase: 'planning',
    plan: onlyLinks ? 'links' : 'guided',
    startedAt: stamp(),
    tasks: [],
    searches: 0,
    pagesRead: 0,
    gaps: [],
  };
  const notify = () => io.update(structuredClone(run));
  notify();
  let plan = defaultPlan(subject);
  const decide = (stage: 'plan' | 'review', context: object) =>
    io.decide && Date.now() < until
      ? io.decide(stage, context).catch(() => undefined)
      : Promise.resolve(undefined);
  if (onlyLinks) {
    plan = links.map((url) => ({
      title: new URL(url).hostname.replace(/^www\./, ''),
      question: 'Read ' + url,
    }));
  } else {
    const response = await decide('plan', {
      question: subject.slice(0, 1500),
      roles: plan.map((p) => p.title),
      sources: channels,
      filters,
    });
    const queries = stringField(response, 'queries');
    if (
      Array.isArray(queries) &&
      queries.length === 3 &&
      queries.every((q) => !!searchText(q)) &&
      new Set(queries.map((q) => searchText(q).toLowerCase())).size === 3
    ) {
      plan = plan.map((p, i) => ({ ...p, question: searchText(queries[i]) }));
      run.plan = 'model';
    }
  }
  run.tasks = plan.map((p, i) => ({
    ...p,
    id: onlyLinks ? 'page-' + (i + 1) : ['overview', 'evidence', 'limits'][i],
    status: 'queued',
    queries: [],
    sources: [],
  }));
  run.phase = 'researching';
  notify();
  const searchCache = new Map<string, ReturnType<ResearchServices['search']>>();
  const readCache = new Map<string, ReturnType<ResearchServices['read']>>();
  const searchQueue = new Semaphore(4),
    readQueue = new Semaphore(4);
  const readPages = new Set<string>();
  const collections = distinct(channels) as SearchSources[];
  const results = await Promise.all(
    run.tasks.map(async (task, i) => {
      const assigned = collections.filter((_, n) => n % plan.length === i);
      const scopes = assigned.length
        ? assigned
        : collections.length
          ? [collections[i % collections.length]]
          : [];
      if (
        task.id === 'evidence' &&
        scopes.includes('web') &&
        !filters.domains.length &&
        !scopes.includes('academic')
      )
        scopes.push('academic');
      task.collections = onlyLinks ? [] : [...scopes];
      const services: ResearchServices = {
        now: io.now,
        step: (step) => {
          if (step.type === 'reading') {
            task.status = 'reading';
            notify();
          }
          io.step(step);
        },
        search: (query, channel) => {
          const promise = share(
            searchCache,
            channel + '\n' + query.toLowerCase(),
            30,
            searchQueue,
            until,
            () => io.search(query, channel),
            [],
          );
          if (!promise) return Promise.resolve([]);
          if (!task.queries.includes(query)) task.queries.push(query);
          run.searches = searchCache.size;
          notify();
          return promise;
        },
        read: (url) =>
          share(readCache, url, 20, readQueue, until, () => io.read(url), {
            title: '',
            body: '',
          }) || Promise.resolve({ title: '', body: '' }),
      };
      const collect = async (query: string, firstRound: boolean) => {
        task.status = 'searching';
        notify();
        const seed = onlyLinks
          ? subject + '\n' + links[i]
          : firstRound && i === 0 && links.length
            ? question
            : subject;
        const rows = await investigate(
          seed,
          scopes,
          filters,
          false,
          services,
          query,
          task.id === 'evidence'
            ? (url) =>
                ['official', 'academic'].includes(classifySourceTrust(url).tier)
                  ? 3
                  : 0
            : undefined,
        );
        for (const s of rows)
          if (s.metadata.sourcePassage) readPages.add(s.metadata.url);
        run.pagesRead = readPages.size;
        return rows;
      };
      try {
        const first = await collect(task.question, true);
        task.sources = first.map((s) => s.metadata.url);
        task.status = 'reviewing';
        notify();
        const evidence = first.slice(0, 5).map((s, index) => ({
          index: index + 1,
          title: s.metadata.title,
          access: s.metadata.sourcePassage ? 'original page' : 'search excerpt',
          text: String(s.metadata.sourcePassage || s.content).slice(0, 600),
        }));
        const review = evidence.length
          ? await decide('review', {
              question: subject.slice(0, 800),
              assignment: task.question,
              role: task.title,
              allowFollowUp: !onlyLinks,
              evidence,
            })
          : undefined;
        const choice = stringField(review, 'nextQuery');
        const stop =
          choice === null && first.some((s) => s.metadata.sourcePassage);
        const follow =
          onlyLinks || stop
            ? ''
            : searchText(choice) || nextLookup(subject, task, first);
        const next =
          follow &&
          follow.toLowerCase() !== task.question.toLowerCase() &&
          Date.now() < until
            ? await collect(follow, false)
            : [];
        const rows = mergeRounds([first, next], 8);
        task.sources = rows.map((s) => s.metadata.url);
        const recommended = chooseExcerpt(first, review);
        task.excerpt = recommended?.original
          ? recommended
          : chooseExcerpt(rows);
        task.status = rows.length ? 'done' : 'empty';
        notify();
        return rows;
      } catch {
        task.status = 'empty';
        task.sources = [];
        notify();
        return [];
      }
    }),
  );
  run.phase = 'reviewing';
  notify();
  const sources = mergeRounds(results, 12);
  const kept = new Set(sources.map((s) => s.metadata.url));
  const usedExcerpts = new Set<string>();
  for (const task of run.tasks) {
    task.sources = task.sources.filter((url) => kept.has(url));
    if (task.excerpt && !kept.has(task.excerpt.url))
      task.excerpt = chooseExcerpt(
        sources.filter((s) => task.sources.includes(s.metadata.url)),
      );
    if (task.excerpt && usedExcerpts.has(task.excerpt.text)) {
      const alternative = sources.filter(
        (s) =>
          task.sources.includes(s.metadata.url) &&
          s.metadata.sourcePassage &&
          !usedExcerpts.has(chooseExcerpt([s])?.text || ''),
      );
      if (alternative.length) task.excerpt = chooseExcerpt(alternative);
    }
    if (task.excerpt) usedExcerpts.add(task.excerpt.text);
    if (!task.sources.length)
      run.gaps.push(
        task.title + ' returned no usable source within this search scope.',
      );
    else if (
      !sources.some(
        (s) =>
          task.sources.includes(s.metadata.url) && s.metadata.sourcePassage,
      )
    )
      run.gaps.push(
        task.title +
          ' has search excerpts only. The original wording remains unchecked.',
      );
  }
  const publishers = new Set(
    sources.map((s) => new URL(s.metadata.url).hostname.replace(/^www\./, '')),
  );
  if (publishers.size === 1 && sources.length > 0)
    run.gaps.push(
      'All retained sources come from ' +
        [...publishers][0] +
        '. Cross-publisher corroboration remains open.',
    );
  if (Date.now() >= until)
    run.gaps.push(
      'The research time limit was reached. Some follow-up searches may remain open.',
    );
  run.phase = 'ready';
  run.finishedAt = stamp();
  notify();
  return { sources, run };
}
