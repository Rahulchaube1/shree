import {
  Globe,
  GraduationCap,
  MessagesSquare,
  Landmark,
  FileBadge2,
  PenLine,
} from '@/components/brand/Icons';

export const sourcesList = [
  {
    name: 'Web',
    description: 'Public websites, including research indexes, with citations',
    key: 'web',
    icon: <Globe className="h-[15px] w-[15px]" />,
  },
  {
    name: 'News',
    description: 'Search reporting from news publishers',
    key: 'news',
    icon: <Globe className="h-[15px] w-[15px]" />,
  },
  {
    name: 'Academic',
    description: 'Research papers, journal records and preprints',
    key: 'academic',
    icon: <GraduationCap className="h-[15px] w-[15px]" />,
  },
  {
    name: 'Social',
    description: 'Community discussions & developer insights',
    key: 'discussions',
    icon: <MessagesSquare className="h-[15px] w-[15px]" />,
  },
  {
    name: 'Finance & SEC',
    description: 'Earnings, market fundamentals & filings',
    key: 'finance',
    icon: <Landmark className="h-[15px] w-[15px]" />,
  },
  {
    name: 'Patents',
    description: 'Prior art, IP disclosures & technical filings',
    key: 'patents',
    icon: <FileBadge2 className="h-[15px] w-[15px]" />,
  },
  {
    name: 'Writing',
    description: 'Direct drafting without web search',
    key: 'writing',
    icon: <PenLine className="h-[15px] w-[15px]" />,
  },
];

export const MODES = [
  { key: 'speed', label: 'Quick search' },
  { key: 'balanced', label: 'Pro search' },
  { key: 'quality', label: 'Deep research' },
  { key: 'council', label: 'Council' },
];
