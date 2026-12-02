'use client';

import { useChat } from '@/lib/hooks/useChat';
import {
  Popover,
  PopoverButton,
  PopoverPanel,
  Switch,
} from '@headlessui/react';
import {
  Globe,
  GraduationCap,
  MessagesSquare,
  Landmark,
  FileBadge2,
  PenLine,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

const sourcesList = [
  {
    name: 'Web',
    description: 'Live web search & verified knowledge',
    key: 'web',
    icon: <Globe className="h-[15px] w-[15px]" />,
  },
  {
    name: 'Academic',
    description: 'Peer-reviewed papers & arXiv preprints',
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

const Sources = () => {
  const { sources, setSources } = useChat();

  const activeCount = sources.length;

  const toggleSource = (key: string, enabled: boolean) => {
    if (key === 'writing') {
      setSources(enabled ? ['web'] : ['writing']);
      return;
    }
    const withoutWriting = sources.filter((s) => s !== 'writing');
    if (!enabled) {
      setSources([...withoutWriting, key]);
    } else {
      setSources(withoutWriting.filter((s) => s !== key));
    }
  };

  return (
    <Popover className="relative">
      {({ open }) => (
        <>
          <PopoverButton
            type="button"
            title="Set focus sources for search"
            className={cn(
              'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] font-medium focus:outline-none transition-colors duration-150',
              open || activeCount > 1 || (activeCount === 1 && sources[0] !== 'web')
                ? 'bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan'
                : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#2A2C2C] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
            )}
          >
            <Globe className="h-[15px] w-[15px]" />
            <span className="hidden md:inline">
              {activeCount === 1
                ? sourcesList.find((s) => s.key === sources[0])?.name || 'Focus'
                : activeCount > 1
                  ? `${activeCount} sources`
                  : 'Focus'}
            </span>
          </PopoverButton>
          <AnimatePresence>
            {open && (
              <PopoverPanel
                static
                className="absolute z-30 mt-2 w-72 right-0"
              >
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  className="origin-top-right flex flex-col bg-white dark:bg-[#202222] border rounded-xl border-light-200 dark:border-dark-200 w-full p-1.5 shadow-xl shadow-black/10 dark:shadow-black/40"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                    Qknow Focus Sources
                  </div>
                  {sourcesList.map((source, i) => {
                    const enabled = sources.includes(source.key);
                    return (
                      <div
                        key={i}
                        className="flex flex-row items-center justify-between hover:bg-light-secondary dark:hover:bg-[#2A2C2C] rounded-lg py-2 px-2.5 cursor-pointer transition-colors"
                        onClick={() => toggleSource(source.key, enabled)}
                      >
                        <div className="flex flex-row items-start gap-2.5 pr-3">
                          <span
                            className={cn(
                              'mt-0.5',
                              enabled
                                ? 'text-pplx-teal dark:text-pplx-cyan'
                                : 'text-pplx-muted-light dark:text-pplx-muted-dark',
                            )}
                          >
                            {source.icon}
                          </span>
                          <div>
                            <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-tight">
                              {source.name}
                            </p>
                            <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark mt-0.5">
                              {source.description}
                            </p>
                          </div>
                        </div>
                        <Switch
                          checked={enabled}
                          className="group relative flex h-4 w-7 shrink-0 cursor-pointer rounded-full bg-light-200 dark:bg-[#343737] p-0.5 duration-200 ease-in-out focus:outline-none transition-colors data-[checked]:bg-pplx-teal dark:data-[checked]:bg-pplx-cyan"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none inline-block size-3 translate-x-0 group-data-[checked]:translate-x-3 rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
                          />
                        </Switch>
                      </div>
                    );
                  })}
                </motion.div>
              </PopoverPanel>
            )}
          </AnimatePresence>
        </>
      )}
    </Popover>
  );
};

export default Sources;
