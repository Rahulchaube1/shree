'use client';

import { Check, Cpu, Loader2, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useEffect, useMemo, useState } from 'react';
import { MinimalProvider } from '@/lib/models/types';
import { useChat } from '@/lib/hooks/useChat';
import { AnimatePresence, motion } from 'motion/react';

const ModelSelector = () => {
  const [providers, setProviders] = useState<MinimalProvider[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const { setChatModelProvider, chatModelProvider } = useChat();

  useEffect(() => {
    const loadProviders = async () => {
      try {
        setIsLoading(true);
        const res = await fetch('/api/providers');
        if (!res.ok) throw new Error('Failed to fetch providers');
        const data: { providers: MinimalProvider[] } = await res.json();
        setProviders(data.providers);
      } catch (error) {
        console.error('Error loading providers:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadProviders();
  }, []);

  const orderedProviders = useMemo(() => {
    if (!chatModelProvider?.providerId) return providers;
    const currentProviderIndex = providers.findIndex(
      (p) => p.id === chatModelProvider.providerId,
    );
    if (currentProviderIndex === -1) return providers;

    const selectedProvider = providers[currentProviderIndex];
    const remainingProviders = providers.filter(
      (_, index) => index !== currentProviderIndex,
    );
    return [selectedProvider, ...remainingProviders];
  }, [providers, chatModelProvider]);

  const activeModelName = useMemo(() => {
    for (const p of providers) {
      if (p.id === chatModelProvider?.providerId) {
        const m = p.chatModels.find((cm) => cm.key === chatModelProvider.key);
        if (m) return m.name;
      }
    }
    return 'Sonar Pro';
  }, [providers, chatModelProvider]);

  const handleModelSelect = (providerId: string, modelKey: string) => {
    setChatModelProvider({ providerId, key: modelKey });
    localStorage.setItem('chatModelProviderId', providerId);
    localStorage.setItem('chatModelKey', modelKey);
  };

  const filteredProviders = orderedProviders
    .map((provider) => ({
      ...provider,
      chatModels: provider.chatModels.filter(
        (model) =>
          model.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          provider.name.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    }))
    .filter((provider) => provider.chatModels.length > 0);

  return (
    <Popover className="relative">
      {({ open, close }) => (
        <>
          <PopoverButton
            type="button"
            title={`Model: ${activeModelName}`}
            className={cn(
              'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] font-medium focus:outline-none transition-colors duration-150',
              open
                ? 'bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan'
                : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-secondary dark:hover:bg-[#2A2C2C] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
            )}
          >
            <Cpu size={14.5} className="text-pplx-teal dark:text-pplx-cyan shrink-0" />
            <span className="hidden md:inline max-w-[110px] truncate">
              {activeModelName}
            </span>
          </PopoverButton>

          <AnimatePresence>
            {open && (
              <PopoverPanel
                className="absolute z-30 mt-2 w-[260px] sm:w-[295px] right-0"
                static
              >
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                  className="origin-top-right bg-white dark:bg-[#202222] max-h-[340px] border rounded-xl border-light-200 dark:border-dark-200 w-full flex flex-col shadow-xl shadow-black/10 dark:shadow-black/40 overflow-hidden"
                >
                  <div className="p-2 border-b border-light-200 dark:border-dark-200">
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-pplx-muted-light dark:text-pplx-muted-dark"
                      />
                      <input
                        type="text"
                        placeholder="Search models..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-light-secondary dark:bg-[#191A1A] rounded-lg text-xs text-pplx-ink dark:text-pplx-offwhite placeholder:text-pplx-muted-light dark:placeholder:text-pplx-muted-dark focus:outline-none border border-transparent focus:border-pplx-teal/40 dark:focus:border-pplx-cyan/40 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="max-h-[270px] overflow-y-auto">
                    {isLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2
                          className="animate-spin text-pplx-teal dark:text-pplx-cyan"
                          size={20}
                        />
                      </div>
                    ) : filteredProviders.length === 0 ? (
                      <div className="text-center py-10 px-4 text-pplx-muted-light dark:text-pplx-muted-dark text-xs">
                        {searchQuery
                          ? 'No matching models'
                          : 'No chat models configured'}
                      </div>
                    ) : (
                      <div className="flex flex-col py-1">
                        {filteredProviders.map((provider, providerIndex) => (
                          <div key={provider.id}>
                            <div className="px-3 py-1.5 sticky top-0 bg-white/95 dark:bg-[#202222]/95 backdrop-blur-sm">
                              <p className="text-[10.5px] font-semibold text-pplx-muted-light dark:text-pplx-muted-dark uppercase tracking-wider">
                                {provider.name}
                              </p>
                            </div>

                            <div className="flex flex-col px-1.5 pb-1.5 space-y-0.5">
                              {provider.chatModels.map((model) => {
                                const isSelected =
                                  chatModelProvider?.providerId ===
                                    provider.id &&
                                  chatModelProvider?.key === model.key;
                                return (
                                  <button
                                    key={model.key}
                                    onClick={() => {
                                      handleModelSelect(provider.id, model.key);
                                      close();
                                    }}
                                    type="button"
                                    className={cn(
                                      'px-2.5 py-2 flex items-center justify-between text-start duration-150 cursor-pointer transition rounded-lg group',
                                      isSelected
                                        ? 'bg-pplx-teal/10 dark:bg-pplx-cyan/15'
                                        : 'hover:bg-light-secondary dark:hover:bg-[#2A2C2C]',
                                    )}
                                  >
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <Cpu
                                        size={14}
                                        className={cn(
                                          'shrink-0',
                                          isSelected
                                            ? 'text-pplx-teal dark:text-pplx-cyan'
                                            : 'text-pplx-muted-light dark:text-pplx-muted-dark',
                                        )}
                                      />
                                      <p
                                        className={cn(
                                          'text-[12.5px] truncate',
                                          isSelected
                                            ? 'text-pplx-teal dark:text-pplx-cyan font-medium'
                                            : 'text-pplx-ink dark:text-pplx-offwhite',
                                        )}
                                      >
                                        {model.name}
                                      </p>
                                    </div>
                                    {isSelected && (
                                      <Check
                                        size={14}
                                        className="text-pplx-teal dark:text-pplx-cyan shrink-0 ml-2"
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>

                            {providerIndex < filteredProviders.length - 1 && (
                              <div className="h-px bg-light-200 dark:bg-dark-200 mx-2 my-1" />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              </PopoverPanel>
            )}
          </AnimatePresence>
        </>
      )}
    </Popover>
  );
};

export default ModelSelector;
