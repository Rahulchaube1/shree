import type { Chunk } from './types';
import { citedSourceIds, validSourceLink } from './searchNotes';

export type ResearchAssignment = {
  id: string;
  title: string;
  question: string;
  status: 'queued' | 'searching' | 'reading' | 'reviewing' | 'done' | 'empty';
  queries: string[];
  collections?: string[];
  sources: string[];
  excerpt?: { url: string; text: string; original: boolean };
};

export type DeepReport = {
  startedAt: string;
  finishedAt?: string;
  phase: 'planning' | 'researching' | 'reviewing' | 'ready';
  plan: 'model' | 'guided' | 'links' | 'documents';
  tasks: ResearchAssignment[];
  searches: number;
  pagesRead: number;
  gaps: string[];
};

export function writerBrief(report: DeepReport, sources: Chunk[]) {
  const passageIndex = (excerpt: NonNullable<ResearchAssignment['excerpt']>) =>
    sources.findIndex(
      (s) =>
        s.metadata.url === excerpt.url &&
        String(s.metadata.sourcePassage || s.content)
          .replace(/\s+/g, ' ')
          .includes(excerpt.text),
    ) + 1;
  return {
    documents: report.plan === 'documents',
    tasks: report.tasks.map((task) => ({
      title: task.title,
      question: task.question,
      references: sources.flatMap((s, i) =>
        task.sources.includes(s.metadata.url) ? [i + 1] : [],
      ),
      additional: sources
        .flatMap((s, i) => {
          const raw = s.metadata.sourcePassage;
          if (
            typeof raw !== 'string' ||
            !task.sources.includes(s.metadata.url) ||
            s.metadata.url === task.excerpt?.url
          )
            return [];
          const clean = raw.replace(/\s+/g, ' ').trim();
          const words =
            clean.match(/^.{40,340}?[.!?。！？](?=\s|$)/u)?.[0] ||
            clean.match(/^.{1,340}(?=\s|$)/u)?.[0];
          return words && words !== task.excerpt?.text
            ? [{ index: i + 1, text: words }]
            : [];
        })
        .slice(0, 1),
      passage:
        task.excerpt && passageIndex(task.excerpt)
          ? {
              index: passageIndex(task.excerpt),
              text: task.excerpt.text,
              original: task.excerpt.original,
            }
          : null,
    })),
    gaps: report.gaps,
  };
}

export type ResearchBrief = ReturnType<typeof writerBrief>;

export function sourceOnlyReport(brief: ResearchBrief) {
  const sections = [
    '*The writing model was unavailable. This report presents excerpts collected by the research team.*',
  ];
  const quoted = new Set<string>();
  for (const task of brief.tasks) {
    const p = task.passage;
    if (p && !quoted.has(p.text)) {
      sections.push(
        '## ' +
          task.title +
          '\n\n' +
          (brief.documents
            ? 'From the attached document'
            : p.original
              ? 'From the original page'
              : 'From the search excerpt') +
          ' [' +
          p.index +
          ']\n\n> ' +
          p.text +
          ' [' +
          p.index +
          ']',
      );
      quoted.add(p.text);
    } else if (task.references.length) {
      sections.push(
        '## ' +
          task.title +
          '\n\n' +
          (p
            ? 'This assignment located the same passage as another assignment. [' +
              p.index +
              ']'
            : 'The sources consulted are listed in the research activity below.'),
      );
    }
    for (const extra of task.additional) {
      if (quoted.has(extra.text)) continue;
      sections.push(
        'Another source [' +
          extra.index +
          '] records the following.\n\n> ' +
          extra.text +
          ' [' +
          extra.index +
          ']',
      );
      quoted.add(extra.text);
    }
  }
  if (brief.gaps.length)
    sections.push(
      '## Evidence limits\n\n' + brief.gaps.map((s) => '- ' + s).join('\n'),
    );
  return sections.join('\n\n');
}

export function reportMarkdown(
  question: string,
  answer: string,
  report: DeepReport,
  sources: Chunk[],
) {
  const output = [
    '# ' + question,
    'Qknows Deep Research · ' +
      (report.finishedAt || report.startedAt).slice(0, 10),
    answer.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '').trim(),
  ];
  output.push(
    '## Research activity',
    report.searches +
      ' search requests · ' +
      report.pagesRead +
      (report.plan === 'documents'
        ? ' documents read'
        : ' original pages read'),
  );
  for (const task of report.tasks) {
    const details = ['### ' + task.title, task.question];
    if (task.queries.length)
      details.push(task.queries.map((q) => '- ' + q).join('\n'));
    if (task.excerpt)
      details.push(
        '> ' +
          task.excerpt.text +
          (task.excerpt.url.startsWith('file_id:')
            ? ''
            : '\n\n' + task.excerpt.url),
      );
    const refs = sources.flatMap((row, i) =>
      task.sources.includes(row.metadata.url) ? ['[' + (i + 1) + ']'] : [],
    );
    if (refs.length) details.push('Sources consulted ' + refs.join(' '));
    output.push(details.join('\n\n'));
  }
  if (report.gaps.length)
    output.push(
      '## Evidence limits',
      report.gaps.map((s) => '- ' + s).join('\n'),
    );
  const ids = new Set(citedSourceIds(answer, sources));
  const refs = sources.flatMap((s, i) => {
    const href = validSourceLink(s.metadata.url);
    if (!href) return [];
    const title = String(s.metadata.title || 'Source').replace(/\s+/g, ' ');
    return [
      '[' +
        (i + 1) +
        '] ' +
        title +
        (ids.has(i + 1) ? ' (cited)' : ' (consulted)') +
        (href.startsWith('file_id:') ? ' · Attached document' : '\n' + href),
    ];
  });
  if (refs.length) output.push('## Sources', refs.join('\n\n'));
  return output.join('\n\n').trim();
}
