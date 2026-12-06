'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';
import type { Chunk } from '@/lib/types';
import { accountStorage } from '@/lib/account/browser';

type KnowledgeEntity = {
  title: string;
  subtitle: string;
  extract: string;
  image: string;
  wikiUrl: string;
  wikidataUrl: string;
  facts: { label: string; value: string }[];
};

export function KnowledgePanelCard({ query }: { query: string }) {
  const [entity, setEntity] = useState<KnowledgeEntity | null>(null);

  useEffect(() => {
    const clean = query.trim();
    if (!clean || clean.length > 90 || /\b(calculate|sqrt|error|typeerror)\b/i.test(clean)) {
      return;
    }
    let cancelled = false;
    fetch('/api/answer-verticals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'knowledge', q: clean }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.entity?.title && data?.entity?.extract) {
          setEntity(data.entity);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [query]);

  if (!entity) return null;

  return (
    <aside className="q-kp-card" aria-label={`Knowledge panel for ${entity.title}`}>
      <div className="q-kp-top">
        {entity.image && (
          <img
            src={entity.image}
            alt={entity.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => (e.currentTarget.hidden = true)}
            className="q-kp-photo"
          />
        )}
        <div className="q-kp-head">
          <div className="q-kp-kicker">
            <img src="/brand/qknows/verified.webp" width={13} height={13} alt="" />
            <span>Knowledge Graph · Quick Facts</span>
          </div>
          <h3>{entity.title}</h3>
          {entity.subtitle && <p className="q-kp-sub">{entity.subtitle}</p>}
          <p className="q-kp-extract">{entity.extract}</p>
        </div>
      </div>

      {entity.facts.length > 0 && (
        <dl className="q-kp-facts">
          {entity.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="q-kp-links">
        {entity.wikiUrl && (
          <a href={entity.wikiUrl} target="_blank" rel="noopener noreferrer">
            Wikipedia <ExternalLink size={11} />
          </a>
        )}
        {entity.wikidataUrl && (
          <a href={entity.wikidataUrl} target="_blank" rel="noopener noreferrer">
            Wikidata <ExternalLink size={11} />
          </a>
        )}
      </div>
    </aside>
  );
}

export function InlineVisualStrip({
  query,
  chatHistory,
  onOpenImagesTab,
}: {
  query: string;
  chatHistory: [string, string][];
  onOpenImagesTab: () => void;
}) {
  const [images, setImages] = useState<{ img_src: string; title: string; url: string }[]>([]);

  useEffect(() => {
    const clean = query.trim();
    if (!clean || /\b(calculate|sqrt|typeerror|syntaxerror)\b/i.test(clean)) return;
    let cancelled = false;
    fetch('/api/images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: clean,
        chatHistory,
        chatModel: {
          providerId: accountStorage.getItem('chatModelProviderId'),
          key: accountStorage.getItem('chatModelKey'),
        },
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.images)) {
          setImages(data.images.slice(0, 4));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [query, chatHistory]);

  if (!images.length) return null;

  return (
    <section className="q-inline-photos" aria-label={`Images for ${query}`}>
      <div className="q-inline-photos-head">
        <span>
          <ImageIcon size={14} /> Visuals related to “{query.slice(0, 48)}”
        </span>
        <button type="button" onClick={onOpenImagesTab}>
          View all images <ArrowRight size={12} />
        </button>
      </div>
      <div className="q-inline-photos-grid">
        {images.map((img, i) => (
          <button
            key={img.img_src + i}
            type="button"
            className="q-inline-photo-item"
            onClick={onOpenImagesTab}
            title={img.title}
          >
            <img
              src={img.img_src}
              alt={img.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const btn = e.currentTarget.closest('button');
                if (btn) btn.hidden = true;
              }}
            />
          </button>
        ))}
      </div>
    </section>
  );
}

export function PeopleAlsoAsk({
  query,
  sources,
  onAsk,
}: {
  query: string;
  sources: Chunk[];
  onAsk: (q: string) => void;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const items = useMemo(() => {
    const clean = query
      .replace(/^(?:who is|what is|tell me about|explain)\s+/i, '')
      .replace(/[?!.]+$/, '')
      .trim()
      .slice(0, 70);
    if (!clean) return [];

    const templates = [
      {
        q: `What are the most important verified facts and background about ${clean}?`,
        hint: sources[0]?.content?.slice(0, 240) || '',
        sourceTitle: sources[0]?.metadata?.title || '',
        sourceUrl: sources[0]?.metadata?.url || '',
      },
      {
        q: `What are the latest developments and timeline for ${clean}?`,
        hint: sources[1]?.content?.slice(0, 240) || '',
        sourceTitle: sources[1]?.metadata?.title || '',
        sourceUrl: sources[1]?.metadata?.url || '',
      },
      {
        q: `What are the main strengths, criticisms, or debates surrounding ${clean}?`,
        hint: sources[2]?.content?.slice(0, 240) || '',
        sourceTitle: sources[2]?.metadata?.title || '',
        sourceUrl: sources[2]?.metadata?.url || '',
      },
      {
        q: `How does ${clean} compare to similar alternatives or peers?`,
        hint: sources[3]?.content?.slice(0, 240) || '',
        sourceTitle: sources[3]?.metadata?.title || '',
        sourceUrl: sources[3]?.metadata?.url || '',
      },
    ];
    return templates;
  }, [query, sources]);

  if (!items.length) return null;

  return (
    <section className="q-paa-box" aria-label="People also ask">
      <div className="q-paa-head">
        <Sparkles size={14} />
        <h3>People also ask</h3>
      </div>
      <div className="q-paa-list">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="q-paa-item">
              <button
                type="button"
                className="q-paa-trigger"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={15}
                  className={isOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
                />
              </button>
              {isOpen && (
                <div className="q-paa-body">
                  {item.hint && <p>{item.hint}…</p>}
                  <div className="q-paa-actions">
                    <button
                      type="button"
                      className="q-paa-ask"
                      onClick={() => onAsk(item.q)}
                    >
                      Get full cited Qknows answer <ArrowRight size={13} />
                    </button>
                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.sourceTitle.slice(0, 42)} <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
