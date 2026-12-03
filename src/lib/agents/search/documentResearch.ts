import { passages } from '../../uploads/retrieve';
import type { StoredFile } from '../../uploads/manager';
import type { DeepReport, ResearchAssignment } from '../../deepReport';
import type { Chunk } from '../../types';
import { originalPassage } from './investigate';
import { chooseExcerpt, type ResearchDecision } from './deepResearch';

export async function researchDocuments(
  question: string,
  files: StoredFile[],
  decide: ResearchDecision,
  update: (run: DeepReport) => void,
) {
  const run: DeepReport = {
    phase: 'researching',
    plan: 'documents',
    startedAt: new Date().toISOString(),
    searches: 0,
    pagesRead: 0,
    tasks: [],
    gaps: [],
  };
  const groups = Array.from({ length: Math.min(files.length, 3) }, (_, i) =>
    files.filter((_, j) => j % Math.min(files.length, 3) === i),
  );
  run.tasks = groups.map((group, i) => ({
    id: 'files-' + i,
    title: group.length === 1 ? group[0].name : 'Document group ' + (i + 1),
    question: 'Read ' + group.map((f) => f.name).join(', '),
    queries: [],
    sources: [],
    status: 'queued',
  }));
  const publish = () => update(structuredClone(run));
  publish();
  const collected = await Promise.all(
    run.tasks.map(async (task, i) => {
      task.status = 'reading';
      publish();
      const rows = passages(
        groups[i],
        [question, 'overview'],
        Math.max(4, groups[i].length),
      ).filter((s) => s.content.trim());
      for (const row of rows) {
        row.metadata.sourcePassage =
          originalPassage(row.content, question) ||
          row.content.trim().slice(0, 480);
        row.metadata.access = 'document';
        row.metadata.retrievedAt = run.startedAt;
      }
      run.pagesRead += new Set(rows.map((s) => s.metadata.url)).size;
      task.sources = [...new Set(rows.map((s) => String(s.metadata.url)))];
      task.status = 'reviewing';
      publish();
      const evidence = rows
        .slice(0, 5)
        .map((s, n) => ({
          index: n + 1,
          title: s.metadata.title,
          text: s.metadata.sourcePassage,
        }));
      const review = evidence.length
        ? await decide('review', {
            question,
            role: 'Document reader',
            allowFollowUp: false,
            evidence,
          }).catch(() => undefined)
        : undefined;
      task.excerpt = chooseExcerpt(rows, review);
      task.status = rows.length ? 'done' : 'empty';
      if (!rows.length)
        run.gaps.push(task.title + ' had no readable passages.');
      publish();
      return rows;
    }),
  );
  run.gaps.push(
    'The report uses the attached documents. External corroboration was outside this search scope.',
  );
  run.phase = 'ready';
  run.finishedAt = new Date().toISOString();
  publish();
  return { sources: collected.flat(), run };
}
