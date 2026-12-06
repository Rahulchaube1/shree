'use client';
import { classifySource } from '@/lib/sectors/trust';
import type { RecordItem } from '@/lib/sectors/types';
import { SourceLogo } from './SourceBadge';

const facetLabels = [
  'Classification',
  'Severity',
  'Alert level',
  'Status',
  'Form',
  'Category',
  'Ransomware use',
  'Cuisine',
  'Country',
  'Channel',
  'Scope',
];

export type ActiveFacet = { label: string; value: string } | null;

export default function ResultsInsights({
  items,
  onSelect,
  activeFacet = null,
  onToggleFacet,
}: {
  items: RecordItem[];
  onSelect?: (item: RecordItem) => void;
  activeFacet?: ActiveFacet;
  onToggleFacet?: (facet: ActiveFacet) => void;
}) {
  if (!items.length) return null;

  let verifiedCount = 0;
  const sources = new Map<string, { name: string; url: string; verified: boolean }>();
  const dates: string[] = [];

  for (const item of items) {
    const meta = classifySource(item.url, item.source);
    if (meta.verified) verifiedCount++;
    if (!sources.has(item.source)) {
      sources.set(item.source, {
        name: item.source,
        url: item.url,
        verified: meta.verified,
      });
    }
    if (item.date && /^\d{4}-\d{2}-\d{2}/.test(item.date)) {
      dates.push(item.date.slice(0, 10));
    }
  }
  dates.sort();
  const dateSpan =
    dates.length > 1 && dates[0] !== dates[dates.length - 1]
      ? `${dates[0]} → ${dates[dates.length - 1]}`
      : dates[0] || '';
  const visualItems = items.filter((i) => i.image).slice(0, 8);

  let facetGroup: { label: string; values: [string, number][] } | null = null;
  if (onToggleFacet && items.length >= 3) {
    for (const label of facetLabels) {
      const counts = new Map<string, number>();
      for (const item of items) {
        const val = item.facts.find((f) => f.label === label)?.value;
        if (val && val.length <= 36) {
          counts.set(val, (counts.get(val) || 0) + 1);
        }
      }
      if (counts.size >= 2 && counts.size <= 10) {
        facetGroup = {
          label,
          values: [...counts.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6),
        };
        break;
      }
    }
  }

  return (
    <div className="qs-insights">
      <div className="qs-insights-bar" aria-label="Results provenance summary">
        <div className="qs-insight-chip">
          <strong>{items.length}</strong>
          <span>{items.length === 1 ? 'record' : 'records'}</span>
        </div>
        {verifiedCount > 0 && (
          <div className="qs-insight-chip qs-insight-verified">
            <img
              src="/brand/qknows/verified.webp"
              width="15"
              height="15"
              alt=""
            />
            <strong>{verifiedCount}</strong>
            <span>verified primary</span>
          </div>
        )}
        {dateSpan && (
          <div className="qs-insight-chip">
            <span>Dates</span>
            <strong>{dateSpan}</strong>
          </div>
        )}
        <div className="qs-insight-logos" aria-label="Publishers in results">
          {[...sources.values()].slice(0, 5).map((s) => (
            <span key={s.name} className="qs-mini-source" title={s.name}>
              <SourceLogo url={s.url} source={s.name} size={16} />
              <span>{s.name}</span>
            </span>
          ))}
        </div>
      </div>

      {facetGroup && onToggleFacet && (
        <div className="qs-facets" aria-label={'Filter by ' + facetGroup.label}>
          <span className="qs-facet-label">{facetGroup.label}:</span>
          {facetGroup.values.map(([val, count]) => {
            const active =
              activeFacet?.label === facetGroup!.label &&
              activeFacet.value === val;
            return (
              <button
                key={val}
                type="button"
                className={`qs-facet-chip ${active ? 'qs-facet-active' : ''}`}
                aria-pressed={active}
                onClick={() =>
                  onToggleFacet(
                    active ? null : { label: facetGroup!.label, value: val },
                  )
                }
              >
                {val} <span>({count})</span>
              </button>
            );
          })}
          {activeFacet && (
            <button
              type="button"
              className="qs-facet-clear"
              onClick={() => onToggleFacet(null)}
            >
              Clear
            </button>
          )}
        </div>
      )}

      {visualItems.length > 0 && (
        <div className="qs-media-strip" aria-label="Visual records gallery">
          {visualItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="qs-media-card"
              onClick={() => onSelect?.(item)}
            >
              <img
                src={item.image}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const card = e.currentTarget.closest('button');
                  if (card) card.hidden = true;
                }}
              />
              <span className="qs-media-caption">
                <SourceLogo url={item.url} source={item.source} size={14} />
                <span>{item.title}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
