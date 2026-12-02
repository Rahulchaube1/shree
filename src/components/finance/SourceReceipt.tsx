import type { Receipt } from '@/lib/finance/insights';
export default function SourceReceipt({
  evidence,
}: {
  evidence?: Receipt | null;
}) {
  if (!evidence) return null;
  return (
    <details className="f-receipt">
      <summary>
        <span className="f-checkmark" aria-hidden="true" />
        {evidence.label}
      </summary>
      <div>
        <p>{evidence.detail}</p>
        <small>
          Record {evidence.period} · Checked{' '}
          {new Date(evidence.checkedAt).toLocaleString(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </small>
        <div>
          {evidence.sources.map((s) => (
            <a
              key={s.name + s.url}
              href={s.url}
              target="_blank"
              rel="noreferrer"
            >
              {s.name}
            </a>
          ))}
        </div>
      </div>
    </details>
  );
}
