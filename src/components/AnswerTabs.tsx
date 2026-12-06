'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Compass,
  GitBranch,
  Globe,
  GraduationCap,
  BookOpen,
  ChevronDown,
  ShortVideo,
  Globe2,
  Image as ImageIcon,
  MapPin,
  MessageSquareText,
  Newspaper,
  ShoppingBag,
  VideoIcon,
} from './brand/Icons';
import { QknowMark } from './PerplexityLogo';
import type { VerticalConfig, VerticalKey } from '@/lib/verticalIntent';

export type AnswerView =
  | 'answer'
  | 'deep'
  | 'sources'
  | 'steps'
  | 'verify'
  | 'study'
  | VerticalKey;

const VERTICAL_ICONS: Record<VerticalKey, React.ReactNode> = {
  photos: <ImageIcon size={17} />,
  videos: <VideoIcon size={17} />,
  news: <Newspaper size={17} />,
  'short-videos': <ShortVideo size={17} />,
  shopping: <ShoppingBag size={17} />,
  forums: <MessageSquareText size={17} />,
  books: <BookOpen size={17} />,
  web: <Globe2 size={17} />,
  maps: <MapPin size={17} />,
};

export default function AnswerTabs({
  id,
  selected,
  select,
  sources,
  steps,
  complete,
  simple,
  running,
  primaryVerticals = [],
  moreVerticals = [],
}: {
  id: string;
  selected: AnswerView;
  select: (v: AnswerView) => void;
  sources: number;
  steps: number;
  complete: boolean;
  simple: boolean;
  running: boolean;
  primaryVerticals?: VerticalConfig[];
  moreVerticals?: VerticalConfig[];
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [moreOpen]);

  const activeMore = moreVerticals.find((m) => m.key === selected);

  // Order requested by user:
  // Qknows | Images | Videos | News | Short videos | Shopping | More (Forums, Books, Web, Maps) | Deep Research | Sources | Steps | Citation matches | Study
  const leftItems: {
    key: AnswerView;
    name: string;
    icon: React.ReactNode;
    show: boolean;
    count: number;
    recommended?: boolean;
  }[] = [
    {
      key: 'answer',
      name: 'Qknows',
      icon: <QknowMark size={21} />,
      show: true,
      count: 0,
    },
    ...primaryVerticals.map((vt) => ({
      key: vt.key as AnswerView,
      name: vt.label,
      icon: VERTICAL_ICONS[vt.key],
      show: !simple,
      count: 0,
      recommended: vt.recommended,
    })),
  ];

  const rightItems: {
    key: AnswerView;
    name: string;
    icon: React.ReactNode;
    show: boolean;
    count: number;
  }[] = [
    {
      key: 'deep',
      name: 'Deep Research',
      icon: <Compass size={16} />,
      show: !simple,
      count: 0,
    },
    {
      key: 'sources',
      name: 'Sources',
      icon: <Globe size={15} />,
      show: sources > 0,
      count: sources,
    },
    {
      key: 'steps',
      name: 'Steps',
      icon: <GitBranch size={15} />,
      show: steps > 0,
      count: steps,
    },
    {
      key: 'verify',
      name: 'Citation matches',
      icon: <BookOpenCheck size={15} />,
      show: complete && sources > 0,
      count: 0,
    },
    {
      key: 'study',
      name: 'Study',
      icon: <GraduationCap size={15} />,
      show: complete && !simple,
      count: 0,
    },
  ];

  const visibleLeft = leftItems.filter((t) => t.show);
  const visibleRight = rightItems.filter((t) => t.show);

  return (
    <div
      className="q-answer-tabs"
      role="tablist"
      aria-label="Answer, vertical search and research tools"
    >
      <div className="q-answer-search-row" role="presentation">
        {visibleLeft.map((t) => (
          <button
            type="button"
            role="tab"
            id={id + '-' + t.key}
            key={t.key}
            aria-selected={selected === t.key}
            aria-controls={id + '-panel'}
            onClick={() => {
              setMoreOpen(false);
              select(t.key);
            }}
          >
            {t.icon}
            <span>{t.name}</span>
            {t.recommended && selected !== t.key && (
              <i className="q-tab-dot" aria-hidden="true" />
            )}
          </button>
        ))}

        {!simple && moreVerticals.length > 0 && (
          <div
            ref={moreRef}
            className="q-more-tabs-wrap"
            onKeyDown={(event) => {
              if (moreOpen && event.key === 'Escape') {
                setMoreOpen(false);
                moreRef.current?.querySelector('button')?.focus();
              }
            }}
          >
            <button
              type="button"
              className="q-more-tabs-btn"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              aria-selected={Boolean(activeMore)}
              onClick={() => setMoreOpen((v) => !v)}
            >
              {activeMore ? VERTICAL_ICONS[activeMore.key] : null}
              <span>{activeMore ? activeMore.label : 'More'}</span>
              <ChevronDown size={13} />
            </button>
            {moreOpen && (
              <div className="q-more-tabs-menu" role="menu">
                {moreVerticals.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    role="menuitem"
                    className={selected === m.key ? 'q-more-item-active' : ''}
                    onClick={() => {
                      setMoreOpen(false);
                      select(m.key);
                    }}
                  >
                    {VERTICAL_ICONS[m.key]}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {visibleRight.length > 0 && (
        <div className="q-answer-research-row" role="presentation">
          {visibleRight.map((t) => (
            <button
              type="button"
              role="tab"
              id={id + '-' + t.key}
              key={t.key}
              aria-selected={selected === t.key}
              aria-controls={id + '-panel'}
              data-active-run={(running && t.key === 'deep') || undefined}
              onClick={() => {
                setMoreOpen(false);
                select(t.key);
              }}
            >
              {t.icon}
              <span>{t.name}</span>
              {t.count > 0 && <small>{t.count}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
