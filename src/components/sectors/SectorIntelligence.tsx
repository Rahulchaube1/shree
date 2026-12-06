'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink } from '@/components/brand/Icons';
import { defaultValue, type Mode, type Sector } from '@/lib/sectors/catalog';
import { sectorIntelligence } from '@/lib/sectors/intelligence';
import { SourceLogo, VerifiedBadge } from './SourceBadge';

function toolHref(s: Sector, toolId: string, values: Record<string, string> = {}) {
  const mode: Mode | undefined = s.modes.find((m) => m.id === toolId);
  if (!mode) return '/sectors/' + s.slug;
  const params = new URLSearchParams({
    tool: mode.id,
    ...Object.fromEntries(mode.fields.map((f) => [f.key, defaultValue(f)])),
    ...values,
  });
  return '/sectors/' + s.slug + '?' + params.toString();
}

export default function SectorIntelligence({ sector }: { sector: Sector }) {
  const info = sectorIntelligence[sector.slug];
  const [tab, setTab] = useState<'pains' | 'ecosystem' | 'verify'>('pains');
  if (!info) return null;

  return (
    <section
      className="qs-intel"
      aria-label={sector.name + ' deep research & solutions'}
    >
      <div className="qs-intel-head">
        <div>
          <p className="qs-kicker">Sector intelligence</p>
          <h2>Real problems, verified tools & authority ecosystem</h2>
          <p className="qs-muted">{info.tagline}</p>
        </div>
        <div className="qs-intel-tabs" role="tablist" aria-label="Intelligence views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pains'}
            className={tab === 'pains' ? 'qs-tab-active' : ''}
            onClick={() => setTab('pains')}
          >
            Pain points & solutions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ecosystem'}
            className={tab === 'ecosystem' ? 'qs-tab-active' : ''}
            onClick={() => setTab('ecosystem')}
          >
            Leading sources ({info.benchmarks.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'verify'}
            className={tab === 'verify' ? 'qs-tab-active' : ''}
            onClick={() => setTab('verify')}
          >
            Verification checklist
          </button>
        </div>
      </div>

      {tab === 'pains' && (
        <div className="qs-pain-grid">
          {info.painSolutions.map((item) => {
            const targetMode = sector.modes.find((m) => m.id === item.tool);
            return (
              <article key={item.pain} className="qs-pain-card">
                <div className="qs-pain-label">Real-world pain point</div>
                <h3>{item.pain}</h3>
                <div className="qs-solution-box">
                  <span className="qs-solution-tag">How Qknows solves it</span>
                  <p>{item.solution}</p>
                </div>
                <div className="qs-pain-footer">
                  {targetMode && (
                    <span className="qs-pain-source">
                      <SourceLogo source={targetMode.source} size={16} />
                      <span>{targetMode.source}</span>
                      <VerifiedBadge source={targetMode.source} compact />
                    </span>
                  )}
                  <Link
                    className="qs-open"
                    href={toolHref(sector, item.tool, item.values)}
                  >
                    {item.actionLabel} <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === 'ecosystem' && (
        <div className="qs-bench-grid">
          {info.benchmarks.map((org) => (
            <a
              key={org.name}
              href={org.url}
              target="_blank"
              rel="noopener noreferrer"
              className="qs-bench-card"
            >
              <div className="qs-bench-top">
                <SourceLogo url={org.url} source={org.name} size={24} />
                <div>
                  <strong>{org.name}</strong>
                  <span className="qs-bench-role">{org.role}</span>
                </div>
                <ExternalLink size={14} />
              </div>
              <p>{org.highlight}</p>
              <div className="qs-bench-meta">
                <VerifiedBadge url={org.url} source={org.name} />
                <span className="qs-bench-host">
                  {new URL(org.url).hostname.replace(/^www\./, '')}
                </span>
              </div>
            </a>
          ))}
        </div>
      )}

      {tab === 'verify' && (
        <div className="qs-verify-box">
          <ol className="qs-verify-list">
            {info.verifyChecklist.map((point, idx) => (
              <li key={idx}>
                <span className="qs-step-num">{idx + 1}</span>
                <span>{point}</span>
              </li>
            ))}
          </ol>
          <p className="qs-verify-foot">
            <img
              src="/brand/qknows/verified.webp"
              width="16"
              height="16"
              alt=""
            />{' '}
            Every live checkable record in Qknows computes a SHA-256 snapshot
            fingerprint — open any record and click{' '}
            <strong>Check source record</strong> to confirm it matches a fresh
            publisher read.
          </p>
        </div>
      )}
    </section>
  );
}
