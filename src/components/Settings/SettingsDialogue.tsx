'use client';

import { Dialog, DialogPanel } from '@headlessui/react';
import {
  ArrowLeft,
  BrainCog,
  ExternalLink,
  Search,
  Sliders,
  ToggleRight,
  X,
} from 'lucide-react';
import Preferences from './Sections/Preferences';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import Loader from '../ui/Loader';
import { cn } from '@/lib/utils';
import Models from './Sections/Models/Section';
import SearchSection from './Sections/Search';
import Select from '@/components/ui/Select';
import Personalization from './Sections/Personalization';
import { QknowWordmark } from '../PerplexityLogo';

const sections = [
  {
    key: 'preferences',
    name: 'Preferences',
    description: 'Customize theme, units, media, and home widgets.',
    icon: Sliders,
    component: Preferences,
    dataAdd: 'preferences',
  },
  {
    key: 'personalization',
    name: 'AI Profile',
    description: 'Customize response tone, format, and system instructions.',
    icon: ToggleRight,
    component: Personalization,
    dataAdd: 'personalization',
  },
  {
    key: 'models',
    name: 'Models',
    description: 'Manage built-in Sonar and external AI provider connections.',
    icon: BrainCog,
    component: Models,
    dataAdd: 'modelProviders',
  },
  {
    key: 'search',
    name: 'Search',
    description: 'Configure optional SearXNG instance and search behavior.',
    icon: Search,
    component: SearchSection,
    dataAdd: 'search',
  },
];

const SettingsDialogue = ({
  isOpen,
  setIsOpen,
}: {
  isOpen: boolean;
  setIsOpen: (active: boolean) => void;
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [config, setConfig] = useState<any>(null);
  const [activeSection, setActiveSection] = useState<string>(sections[0].key);
  const [selectedSection, setSelectedSection] = useState(sections[0]);

  useEffect(() => {
    setSelectedSection(sections.find((s) => s.key === activeSection)!);
  }, [activeSection]);

  useEffect(() => {
    if (isOpen) {
      const fetchConfig = async () => {
        try {
          const res = await fetch('/api/config', {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
          });
          const data = await res.json();
          setConfig(data);
        } catch (error) {
          console.error('Error fetching config:', error);
          toast.error('Failed to load configuration.');
        } finally {
          setIsLoading(false);
        }
      };

      fetchConfig();
    }
  }, [isOpen]);

  return (
    <Dialog
      open={isOpen}
      onClose={() => setIsOpen(false)}
      className="relative z-50"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
        className="fixed inset-0 flex w-screen items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm h-screen"
      >
        <DialogPanel className="border border-light-200 dark:border-dark-200 bg-light-primary dark:bg-[#212121] rounded-2xl h-[92vh] w-full max-w-[920px] lg:h-[82vh] overflow-hidden flex flex-col shadow-2xl">
          {isLoading ? (
            <div className="flex items-center justify-center h-full w-full">
              <Loader />
            </div>
          ) : (
            <div className="flex flex-1 h-full overflow-hidden">
              {/* Left Settings Sidebar */}
              <div className="hidden lg:flex flex-col justify-between w-[230px] border-r border-light-200 dark:border-dark-200 bg-light-secondary/70 dark:bg-[#303030] h-full px-3 py-4 overflow-y-auto shrink-0">
                <div className="flex flex-col">
                  <div className="px-2.5 pb-4 mb-2 border-b border-light-200/80 dark:border-dark-200/80">
                    <QknowWordmark size="sm" />
                  </div>

                  <div className="flex flex-col items-start space-y-1 mt-2">
                    {sections.map((section) => {
                      const active = activeSection === section.key;
                      return (
                        <button
                          key={section.dataAdd}
                          type="button"
                          className={cn(
                            'flex flex-row items-center gap-2.5 px-3 py-2 rounded-lg w-full text-[13.5px] transition-colors',
                            active
                              ? 'bg-light-200/90 dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite font-medium'
                              : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-200/50 dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                          )}
                          onClick={() => setActiveSection(section.key)}
                        >
                          <section.icon
                            size={16}
                            className={cn(
                              active
                                ? 'text-pplx-teal dark:text-pplx-cyan'
                                : 'opacity-80',
                            )}
                          />
                          <span>{section.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col space-y-1 pt-4 px-2.5 border-t border-light-200/80 dark:border-dark-200/80">
                  <p className="text-[11px] font-medium text-pplx-ink/80 dark:text-pplx-offwhite/80">
                    Qknow AI Engine
                  </p>
                  <p className="text-[10.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                    Verified Search &amp; Studio Suite
                  </p>
                </div>
              </div>

              {/* Right Content Panel */}
              <div className="w-full flex flex-col overflow-hidden min-w-0">
                {/* Mobile Settings Header */}
                <div className="flex flex-row lg:hidden items-center justify-between gap-3 px-4 py-3 border-b border-light-200 dark:border-dark-200 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#383838]"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div className="flex-1 max-w-[200px]">
                    <Select
                      options={sections.map((section) => ({
                        value: section.key,
                        label: section.name,
                      }))}
                      value={activeSection}
                      onChange={(e) => setActiveSection(e.target.value)}
                      className="!text-xs"
                    />
                  </div>
                </div>

                {selectedSection.component && (
                  <div className="flex flex-1 flex-col overflow-hidden">
                    <div className="border-b border-light-200 dark:border-dark-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
                      <div>
                        <h4 className="font-semibold text-pplx-ink dark:text-pplx-offwhite text-[15px]">
                          {selectedSection.name}
                        </h4>
                        <p className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark mt-0.5">
                          {selectedSection.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsOpen(false)}
                        title="Close settings"
                        className="hidden lg:flex p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:bg-light-secondary dark:hover:bg-[#383838] transition-colors"
                      >
                        <X size={17} />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                      <selectedSection.component
                        fields={config.fields[selectedSection.dataAdd]}
                        values={config.values[selectedSection.dataAdd]}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogPanel>
      </motion.div>
    </Dialog>
  );
};

export default SettingsDialogue;
