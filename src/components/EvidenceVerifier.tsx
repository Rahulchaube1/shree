'use client';

import React, { useMemo } from 'react';
import {
  BookOpenText,
  AlertTriangle,
  HelpCircle,
  ExternalLink,
  Swords,
  Quote,
  Search,
} from '@/components/brand/Icons';
import { Chunk } from '@/lib/types';
import {
  classifySourceTrust,
  verifyAnswerClaims,
  SourceTrustTier,
} from '@/lib/trustScore';
import { cn } from '@/lib/utils';

const TIER_STYLES: Record<
  SourceTrustTier,
  { badge: string; dot: string; label: string }
> = {
  academic: {
    badge:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    dot: 'bg-emerald-500',
    label: 'Academic',
  },
  official: {
    badge:
      'bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/25 dark:border-pplx-cyan/30',
    dot: 'bg-pplx-teal dark:bg-pplx-cyan',
    label: 'Primary Ref',
  },
  editorial: {
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
    dot: 'bg-sky-500',
    label: 'Editorial',
  },
  community: {
    badge:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
    dot: 'bg-amber-500',
    label: 'Community',
  },
  web: {
    badge:
      'bg-light-secondary dark:bg-[#383838] text-pplx-muted-light dark:text-pplx-muted-dark border-light-200 dark:border-dark-200',
    dot: 'bg-neutral-400',
    label: 'Web Source',
  },
};

export const TrustTierBadge = ({
  url,
  compact = false,
}: {
  url: string;
  compact?: boolean;
}) => {
  const meta = classifySourceTrust(url);
  const style = TIER_STYLES[meta.tier];

  return (
    <span
      title={`${meta.label}${meta.verified ? ' · Verified primary source' : ''} (${meta.domain})`}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-medium whitespace-nowrap',
        compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]',
        style.badge,
      )}
    >
      {meta.verified ? (
        <img
          src="/brand/qknows/verified.webp"
          width={compact ? 11 : 12}
          height={compact ? 11 : 12}
          alt=""
          className="shrink-0"
        />
      ) : (
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', style.dot)} />
      )}
      <span>{meta.label}</span>
    </span>
  );
};

interface EvidenceVerifierProps {
  query: string;
  markdownText: string;
  sources: Chunk[];
  onRedTeam: (prompt: string) => void;
  disabled?: boolean;
}

const EvidenceVerifier = ({
  query,
  markdownText,
  sources,
  onRedTeam,
  disabled = false,
}: EvidenceVerifierProps) => {
  const report = useMemo(
    () => verifyAnswerClaims(markdownText, sources),
    [markdownText, sources],
  );

  const tierBreakdown = useMemo(() => {
    const counts: Record<SourceTrustTier, number> = {
      academic: 0,
      official: 0,
      editorial: 0,
      community: 0,
      web: 0,
    };
    for (const s of sources) {
      const t = classifySourceTrust(s.metadata?.url || '').tier;
      counts[t]++;
    }
    return counts;
  }, [sources]);

  const handleRedTeam = () => {
    onRedTeam(
      `Red-team and critically stress-test the claims about "${query}". Highlight counter-evidence, caveats, missing context, or conflicting findings.`,
    );
  };

  if (sources.length === 0) {
    return (
      <div className="rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-5 text-center">
        <BookOpenText
          size={24}
          className="mx-auto text-pplx-muted-light dark:text-pplx-muted-dark mb-2"
        />
        <p className="text-[14px] font-medium text-pplx-ink dark:text-pplx-offwhite">
          No source excerpts available yet
        </p>
        <p className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark mt-1">
          Run a Web, Academic, Finance, or Patents search to compare an answer with its source excerpts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Groundedness Overview Card */}
      <div className="rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan shrink-0">
              <BookOpenText size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[15px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                  Citation matches
                </h3>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums',
                    report.overallScore >= 55
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : report.overallScore >= 30
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
                  )}
                >
                  {report.overallScore}% average word overlap
                </span>
              </div>
              <p className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark mt-0.5">
                {report.matchedCount} of {report.totalClaims} extracted claims
                share at least 45% of their keywords with a source passage. Open the source to check its meaning and context.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={handleRedTeam}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-medium bg-light-secondary dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite border border-light-200 dark:border-[#424242] hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 hover:text-pplx-teal dark:hover:text-pplx-cyan transition-colors disabled:opacity-50 shrink-0"
          >
            <Swords size={14} />
            <span>Red-Team Claims</span>
          </button>
        </div>

        {/* Source Credibility Tier Strip */}
        <div className="flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-light-200/70 dark:border-dark-200/70">
          <span className="text-[11px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark mr-1">
            Sources
          </span>
          {(Object.keys(tierBreakdown) as SourceTrustTier[])
            .filter((tier) => tierBreakdown[tier] > 0)
            .map((tier) => (
              <span
                key={tier}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-medium',
                  TIER_STYLES[tier].badge,
                )}
              >
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full',
                    TIER_STYLES[tier].dot,
                  )}
                />
                {TIER_STYLES[tier].label}
                <span className="opacity-75 tabular-nums">
                  ({tierBreakdown[tier]})
                </span>
              </span>
            ))}
        </div>
      </div>

      {/* Individual Claim Proof Cards */}
      <div className="space-y-2.5">
        {report.claims.map((item, idx) => {
          const isMatched = item.status === 'matched';
          const isPartial = item.status === 'partial';
          return (
            <div
              key={idx}
              className="rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[13.5px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-snug">
                  {item.claim}
                </p>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0',
                    isMatched
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : isPartial
                        ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
                  )}
                >
                  {isMatched ? (
                    <Search size={12} />
                  ) : isPartial ? (
                    <AlertTriangle size={12} />
                  ) : (
                    <HelpCircle size={12} />
                  )}
                  <span>
                    {isMatched
                      ? `Word overlap · ${item.overlap}%`
                      : isPartial
                        ? `Word overlap · ${item.overlap}%`
                        : 'Check Source'}
                  </span>
                </span>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-light-secondary/75 dark:bg-[#212121] border border-light-200/80 dark:border-dark-200/80 px-3 py-2">
                <Quote
                  size={13}
                  className="text-pplx-teal dark:text-pplx-cyan shrink-0 mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-pplx-ink/85 dark:text-pplx-offwhite/85 italic leading-relaxed">
                    &ldquo;{item.matchedQuote}&rdquo;
                  </p>
                  {item.sourceUrl && (
                    <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <TrustTierBadge url={item.sourceUrl} compact />
                        <span className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark truncate max-w-[260px]">
                          {item.sourceTitle}
                        </span>
                      </div>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-pplx-teal dark:text-pplx-cyan hover:underline shrink-0"
                      >
                        <span>Inspect source</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EvidenceVerifier;
