import { createHash } from 'node:crypto';
import type { RecordItem, Results } from './types';

export function fingerprint(p: RecordItem) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        p.id,
        p.source,
        p.url,
        p.title,
        p.date || '',
        p.dateLabel || '',
        p.description || '',
        p.facts.map((f) => [f.label, f.value]),
        p.status || '',
        ...(p.fare || p.carrier ? [p.fare || null, p.carrier || null] : []),
        ...(p.flight ? [p.flight] : []),
        p.links?.map((l) => [l.name, l.url]) || [],
      ]),
    )
    .digest('hex');
}
export function checkRecord(fresh: Results, id: string, snapshot: string) {
  const checkedAt = new Date().toISOString();
  if (fresh.stale) return { status: 'unavailable' as const, checkedAt };
  const p = fresh.items.find((r) => r.id === id);
  if (!p) return { status: 'missing' as const, checkedAt };
  if (fingerprint(p) !== snapshot)
    return { status: 'changed' as const, checkedAt };
  if (
    p.verifiable === false ||
    !p.url ||
    !p.source ||
    (!p.facts.length && !p.date && !p.description)
  )
    return { status: 'unavailable' as const, checkedAt };
  return {
    status: 'matched' as const,
    checkedAt,
    source: p.source,
    url: p.url,
    fields: [
      'Title',
      ...(p.date ? [p.dateLabel || 'Source date'] : []),
      ...p.facts.map((f) => f.label),
      ...(p.description ? ['Description'] : []),
    ],
  };
}
