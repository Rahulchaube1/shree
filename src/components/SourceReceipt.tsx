import type { VerificationReceipt } from '@/lib/answerEvidence';
import styles from './SourceReceipt.module.css';

export default function SourceReceipt({
  evidence,
}: {
  evidence?: VerificationReceipt | null;
}) {
  if (!evidence) return null;
  return (
    <details className={`f-receipt ${styles.receipt}`}>
      <summary>
        {/* The adjacent text names the check for screen readers. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/qknows/verified.webp" alt="" width={22} height={22} />
        {evidence.label}
      </summary>
      <div className={styles.detail}>
        <p>{evidence.detail}</p>
        <small>
          {evidence.period && <>Record {evidence.period} · </>}
          Checked{' '}
          <time dateTime={evidence.checkedAt}>
            {new Date(evidence.checkedAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </time>
        </small>
        {evidence.sources.length > 0 && (
          <div className={styles.links}>
            {evidence.sources.map((source) => (
              <a
                key={source.url}
                href={source.url}
                target="_blank"
                rel="noreferrer"
              >
                {source.name}
              </a>
            ))}
          </div>
        )}
      </div>
    </details>
  );
}
