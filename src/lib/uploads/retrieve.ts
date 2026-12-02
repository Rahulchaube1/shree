import type { StoredFile } from './manager';
import type { Chunk } from '../types';
const words = (s: string) =>
  s.toLowerCase().match(/[\p{L}\p{N}_-]{2,}/gu) || [];
export function passages(
  files: StoredFile[],
  queries: string[],
  limit: number,
): Chunk[] {
  const terms = new Set(words(queries.join(' ')));
  const rows = files.flatMap((f) =>
    f.chunks.map((chunk, i) => ({
      file: f,
      index: i,
      content: chunk.content,
      tokens: words(chunk.content),
    })),
  );
  const docs = new Map<string, number>();
  for (const row of rows)
    for (const term of new Set(row.tokens))
      if (terms.has(term)) docs.set(term, (docs.get(term) || 0) + 1);
  const ranked = rows
    .map((row) => {
      const counts = new Map<string, number>();
      for (const term of row.tokens)
        if (terms.has(term)) counts.set(term, (counts.get(term) || 0) + 1);
      let score = 0;
      for (const [term, n] of counts)
        score +=
          (1 + Math.log(n)) *
          Math.log(1 + (rows.length + 1) / ((docs.get(term) || 0) + 1));
      for (const term of new Set(words(row.file.name)))
        if (terms.has(term)) score += 2;
      return { ...row, score: score / Math.sqrt(1 + row.tokens.length / 450) };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index);
  // Give folder-wide summaries a passage from every file before using more from one file.
  const broad =
    files.length > 1 &&
    /summari[sz]e|summary|overview|all (?:the )?(?:files|documents)|compare (?:the |these |my )?(?:files|documents)/i.test(
      queries.join(' '),
    );
  const represented = new Set<string>();
  const first = broad
    ? ranked.filter((r) => {
        if (represented.has(r.file.id)) return false;
        represented.add(r.file.id);
        return true;
      })
    : [];
  const preferred = new Set(first);
  const chosen = [...first, ...ranked.filter((r) => !preferred.has(r))].slice(
    0,
    limit,
  );
  return chosen.map(({ file, content, index }) => ({
    content,
    metadata: {
      fileId: file.id,
      fileName: file.name,
      title: file.name,
      url: 'file_id://' + file.id,
      passage: index + 1,
    },
  }));
}
