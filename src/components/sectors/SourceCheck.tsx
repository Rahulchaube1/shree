'use client';
import { useState } from 'react';
import { ExternalLink } from '@/components/brand/Icons';
import type { RecordItem } from '@/lib/sectors/types';

type Receipt = {
  status: 'matched' | 'changed' | 'missing' | 'unavailable';
  checkedAt?: string;
  source?: string;
  url?: string;
  fields?: string[];
};
export default function SourceCheck({
  item,
  endpoint,
}: {
  item: RecordItem;
  endpoint: string;
}) {
  const [reading, setReading] = useState(false),
    [receipt, setReceipt] = useState<Receipt | null>(null);
  if (!item.snapshot) return null;
  async function check() {
    setReading(true);
    try {
      const url = new URL(endpoint, window.location.origin);
      url.searchParams.set('check', item.id);
      if (item.sourceKey) url.searchParams.set('sourceKey', item.sourceKey);
      url.searchParams.set('snapshot', item.snapshot!);
      const response = await fetch(url, { cache: 'no-store' }),
        data = await response.json();
      setReceipt(
        response.ok &&
          ['matched', 'changed', 'missing', 'unavailable'].includes(data.status)
          ? data
          : { status: 'unavailable' },
      );
    } catch {
      setReceipt({ status: 'unavailable' });
    } finally {
      setReading(false);
    }
  }
  const problems = {
    changed:
      'The publisher’s fields have changed. Refresh the records to see the latest version.',
    missing: 'This record no longer appears in the current source results.',
    unavailable: 'The source could not be checked just now.',
  };
  return (
    <div className="qs-check">
      <button
        type="button"
        className="qs-action"
        onClick={check}
        disabled={reading}
      >
        {reading
          ? 'Checking source…'
          : receipt
            ? 'Check again'
            : 'Check source record'}
      </button>
      <div aria-live="polite">
        {receipt?.status === 'matched' ? (
          <details open>
            <summary>
              <img
                src="/brand/qknows/verified.webp"
                width="20"
                height="20"
                alt=""
              />{' '}
              Source record matched
            </summary>
            <p>
              A second read from {receipt.source} matched{' '}
              {receipt.fields?.join(', ')}.
            </p>
            <p>
              <time dateTime={receipt.checkedAt}>
                {new Date(receipt.checkedAt!).toLocaleString()}
              </time>{' '}
              ·{' '}
              <a href={receipt.url} target="_blank" rel="noopener noreferrer">
                View publisher record <ExternalLink size={13} />
              </a>
            </p>
          </details>
        ) : (
          receipt && <p>{problems[receipt.status]}</p>
        )}
      </div>
    </div>
  );
}
