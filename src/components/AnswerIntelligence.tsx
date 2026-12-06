'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Search,
  Sparkles,
} from '@/components/brand/Icons';
import type { AnswerAnalysis } from '@/lib/answerInsights';

export function AnswerMetaBar({
  analysis,
  onOpenSources,
  onOpenVerify,
}: {
  analysis: AnswerAnalysis;
  onOpenSources?: () => void;
  onOpenVerify?: () => void;
}) {
  const [outlineOpen, setOutlineOpen] = useState(false);

  if (analysis.wordCount < 15 && analysis.sourceStats.total === 0) return null;

  function scrollToHeading(id: string) {
    setOutlineOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <div className="q-meta-bar" aria-label="Answer overview">
      <div className="q-meta-chips">
        {analysis.wordCount > 0 && (
          <span className="q-meta-chip">
            ~{analysis.readingMinutes} min read · {analysis.wordCount} words
          </span>
        )}
        {analysis.sourceStats.verifiedPrimary > 0 && (
          <button
            type="button"
            className="q-meta-chip q-meta-verified"
            onClick={onOpenSources}
            title="View verified primary and academic sources"
          >
            <img
              src="/brand/qknows/verified.webp"
              width={13}
              height={13}
              alt=""
            />
            <strong>{analysis.sourceStats.verifiedPrimary}</strong>
            <span>
              verified primary{' '}
              {analysis.sourceStats.verifiedPrimary === 1 ? 'source' : 'sources'}
            </span>
          </button>
        )}
        {analysis.sourceStats.uniqueDomains > 1 && (
          <button
            type="button"
            className="q-meta-chip"
            onClick={onOpenSources}
          >
            <strong>{analysis.sourceStats.uniqueDomains}</strong> domains
          </button>
        )}
        {analysis.citationCoverage > 0 && (
          <button
            type="button"
            className="q-meta-chip"
            onClick={onOpenVerify}
            title="Inspect citation coverage and claim overlap"
          >
            <strong>{analysis.citationCoverage}%</strong> cited statements
          </button>
        )}
        {analysis.sourceStats.dateSpan && (
          <span className="q-meta-chip">
            Dates · <strong>{analysis.sourceStats.dateSpan}</strong>
          </span>
        )}
        {analysis.headings.length >= 2 && (
          <button
            type="button"
            className="q-meta-chip q-meta-outline-btn"
            aria-expanded={outlineOpen}
            onClick={() => setOutlineOpen((v) => !v)}
          >
            <BookOpen size={12} />
            <span>Outline ({analysis.headings.length})</span>
            <ChevronDown size={12} />
          </button>
        )}
      </div>

      {outlineOpen && analysis.headings.length >= 2 && (
        <nav className="q-outline-drawer" aria-label="Answer sections">
          {analysis.headings.map((h) => (
            <button
              key={h.id}
              type="button"
              style={{ paddingLeft: `${Math.max(0, h.level - 2) * 12 + 8}px` }}
              onClick={() => scrollToHeading(h.id)}
            >
              {h.text}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

export function AnswerKeyFigures({ analysis }: { analysis: AnswerAnalysis }) {
  if (analysis.keyMetrics.length < 2) return null;
  return (
    <details className="q-key-figures-box">
      <summary>
        <span>
          Key figures &amp; metrics extracted from this answer ({analysis.keyMetrics.length})
        </span>
      </summary>
      <div className="q-key-figures-grid">
        {analysis.keyMetrics.map((m, idx) => (
          <div key={idx} className="q-figure-card">
            <strong>{m.value}</strong>
            <p>{m.context}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

export function AnswerSectorBridge({ analysis }: { analysis: AnswerAnalysis }) {
  if (!analysis.matchedSectors.length) return null;
  return (
    <section
      className="q-sector-bridge"
      aria-label="Live primary-source sector tools"
    >
      <div className="q-sector-bridge-head">
        <span>Explore live primary-source data in Qknows Sectors</span>
        <Link href="/sectors" prefetch={false}>
          All 24 sectors <ArrowUpRight size={12} />
        </Link>
      </div>
      <div className="q-sector-bridge-grid">
        {analysis.matchedSectors.map((sec) => (
          <Link
            key={sec.slug}
            href={`/sectors/${sec.slug}?tool=${encodeURIComponent(sec.toolId)}`}
            prefetch={false}
            className="q-sector-bridge-card"
          >
            <img
              src={`/brand/qknows/sectors/${sec.slug}-icon.webp`}
              width={28}
              height={28}
              alt=""
              className="rounded-lg shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="q-sector-bridge-title">
                <strong>{sec.name}</strong>
                <span>{sec.toolLabel}</span>
              </div>
              <p>{sec.reason}</p>
            </div>
            <ArrowUpRight size={14} className="shrink-0 opacity-70" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function SelectionAskWrapper({
  question,
  disabled,
  onAsk,
  children,
}: {
  question: string;
  disabled: boolean;
  onAsk: (prompt: string) => void;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{
    text: string;
    top: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    function handleSelectionChange() {
      const sel = window.getSelection();
      const box = containerRef.current;
      if (!sel || sel.isCollapsed || !box) {
        setSelection(null);
        return;
      }
      const text = sel.toString().replace(/\s+/g, ' ').trim();
      if (text.length < 10 || text.length > 420) {
        setSelection(null);
        return;
      }
      const anchor = sel.anchorNode;
      const focus = sel.focusNode;
      if (!anchor || !focus || !box.contains(anchor) || !box.contains(focus)) {
        setSelection(null);
        return;
      }
      try {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        const boxRect = box.getBoundingClientRect();
        if (!rect.width && !rect.height) {
          setSelection(null);
          return;
        }
        const left = Math.min(
          Math.max(12, rect.left - boxRect.left + rect.width / 2),
          Math.max(12, boxRect.width - 12),
        );
        const top = Math.max(0, rect.top - boxRect.top - 42);
        setSelection({ text, top, left });
      } catch {
        setSelection(null);
      }
    }

    document.addEventListener('mouseup', handleSelectionChange);
    document.addEventListener('keyup', handleSelectionChange);
    return () => {
      document.removeEventListener('mouseup', handleSelectionChange);
      document.removeEventListener('keyup', handleSelectionChange);
    };
  }, []);

  function run(prefix: string) {
    if (!selection || disabled) return;
    const excerpt = selection.text;
    setSelection(null);
    window.getSelection()?.removeAllRanges();
    onAsk(
      `${prefix}\n\nSelected excerpt: "${excerpt}"\nContext question: ${question.slice(0, 300)}`,
    );
  }

  return (
    <div ref={containerRef} className="relative">
      {selection && !disabled && (
        <div
          className="q-selection-bar"
          style={{ top: `${selection.top}px`, left: `${selection.left}px` }}
          role="toolbar"
          aria-label="Ask about selected text"
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            onClick={() =>
              run('Explain this selected excerpt clearly with a concrete example.')
            }
          >
            <Sparkles size={12} />
            Explain
          </button>
          <button
            type="button"
            onClick={() =>
              run(
                'Verify this specific claim against primary authoritative sources and flag any caveats or discrepancies.',
              )
            }
          >
            <Search size={12} />
            Verify
          </button>
          <button
            type="button"
            onClick={() =>
              run('Go deeper into this point with additional data, edge cases and citations.')
            }
          >
            Deep dive
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
