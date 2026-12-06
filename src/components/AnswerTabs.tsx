'use client';

import {
  BookOpenCheck,
  Compass,
  GitBranch,
  Globe,
  GraduationCap,
} from './brand/Icons';
import {
  BookOpen,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Newspaper,
  ShoppingBag,
  Video,
} from 'lucide-react';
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
  maps: <MapPin size={14} />,
  photos: <ImageIcon size={14} />,
  videos: <Video size={14} />,
  news: <Newspaper size={14} />,
  books: <BookOpen size={14} />,
  shopping: <ShoppingBag size={14} />,
  forums: <MessageSquare size={14} />,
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
  verticalTabs = [],
}: {
  id: string;
  selected: AnswerView;
  select: (v: AnswerView) => void;
  sources: number;
  steps: number;
  complete: boolean;
  simple: boolean;
  running: boolean;
  verticalTabs?: VerticalConfig[];
}) {
  const coreItems: {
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
    ...verticalTabs.map((vt) => ({
      key: vt.key as AnswerView,
      name: vt.label,
      icon: VERTICAL_ICONS[vt.key],
      show: !simple,
      count: 0,
      recommended: vt.recommended,
    })),
  ];

  const shown = coreItems.filter((t) => t.show);
  return (
    <div
      className="q-answer-tabs"
      role="tablist"
      aria-label="Answer, sources and vertical search tools"
    >
      {shown.map((t, index) => (
        <button
          type="button"
          role="tab"
          id={id + '-' + t.key}
          key={t.key}
          aria-selected={selected === t.key}
          aria-controls={id + '-panel'}
          tabIndex={selected === t.key ? 0 : -1}
          data-active-run={(running && t.key === 'deep') || undefined}
          data-recommended={t.recommended || undefined}
          onClick={() => select(t.key)}
          onKeyDown={(e) => {
            const next =
              e.key === 'ArrowRight'
                ? (index + 1) % shown.length
                : e.key === 'ArrowLeft'
                  ? (index + shown.length - 1) % shown.length
                  : e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? shown.length - 1
                      : -1;
            if (next < 0) return;
            e.preventDefault();
            select(shown[next].key);
            e.currentTarget.parentElement
              ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
              [next]?.focus();
          }}
        >
          {t.icon}
          <span>{t.name}</span>
          {t.count > 0 && <small>{t.count}</small>}
          {t.recommended && selected !== t.key && (
            <i className="q-tab-dot" aria-hidden="true" />
          )}
        </button>
      ))}
    </div>
  );
}
