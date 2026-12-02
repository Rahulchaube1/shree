'use client';

import { Compass } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import SmallNewsCard from '@/components/Discover/SmallNewsCard';
import MajorNewsCard from '@/components/Discover/MajorNewsCard';

export interface Discover {
  title: string;
  content: string;
  url: string;
  thumbnail: string;
  source?: string;
  publishedAt?: string;
}

const topics: { key: string; display: string }[] = [
  { display: 'Tech & Science', key: 'tech' },
  { display: 'Finance', key: 'finance' },
  { display: 'Art & Culture', key: 'art' },
  { display: 'Sports', key: 'sports' },
  { display: 'Entertainment', key: 'entertainment' },
];

const DiscoverPage = () => {
  const [discover, setDiscover] = useState<Discover[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTopic, setActiveTopic] = useState<string>(topics[0].key);

  const fetchArticles = async (topic: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/discover?topic=${topic}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to load stories');
      }

      const articles = (data.blogs || []).filter(
        (blog: Discover) => blog.thumbnail,
      );
      setDiscover(articles);
    } catch (err: any) {
      console.error('Error fetching discover feed:', err.message);
      toast.error('Unable to load Discover stories right now');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Discover — Qknow';
    fetchArticles(activeTopic);
  }, [activeTopic]);

  return (
    <div className="pb-28 lg:pb-12">
      {/* Perplexity Sticky Discover Header */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-6 pb-4 bg-light-primary/90 dark:bg-dark-primary/90 backdrop-blur-md border-b border-light-200/80 dark:border-dark-200/80">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Compass
              size={26}
              className="text-pplx-teal dark:text-pplx-cyan shrink-0"
            />
            <h1 className="text-[32px] sm:text-[36px] font-normal tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite font-serif leading-none">
              Discover
            </h1>
          </div>

          <div className="flex flex-row items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {topics.map((t) => {
              const active = activeTopic === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTopic(t.key)}
                  className={cn(
                    'rounded-full text-[13px] font-medium px-3.5 py-1.5 whitespace-nowrap transition-all duration-150 border',
                    active
                      ? 'bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/40 dark:border-pplx-cyan/40'
                      : 'bg-white/70 dark:bg-[#303030] border-light-200 dark:border-dark-200 text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:border-light-300 dark:hover:border-dark-300',
                  )}
                >
                  {t.display}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Editorial Feed */}
      {loading ? (
        <div className="pt-6 space-y-6 animate-pulse">
          <div className="h-64 rounded-2xl bg-light-secondary dark:bg-[#303030] border border-light-200 dark:border-dark-200" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-64 rounded-2xl bg-light-secondary dark:bg-[#303030] border border-light-200 dark:border-dark-200"
              />
            ))}
          </div>
        </div>
      ) : !discover || discover.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Compass
            size={36}
            className="text-pplx-muted-light dark:text-pplx-muted-dark mb-3 opacity-60"
          />
          <p className="text-sm font-medium text-pplx-ink dark:text-pplx-offwhite">
            No stories available for this topic right now.
          </p>
          <p className="text-xs text-pplx-muted-light dark:text-pplx-muted-dark mt-1">
            Try switching categories above or check back shortly.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 pt-6 w-full">
          {/* Mobile / Tablet Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
            {discover.map((item, i) => (
              <SmallNewsCard key={`mobile-${i}`} item={item} />
            ))}
          </div>

          {/* Desktop Editorial Magazine Layout */}
          <div className="hidden lg:flex lg:flex-col lg:gap-6">
            {(() => {
              const sections: React.ReactNode[] = [];
              let index = 0;
              let flip = false;

              while (index < discover.length) {
                sections.push(
                  <MajorNewsCard
                    key={`major-${index}`}
                    item={discover[index]}
                    isLeft={flip}
                  />,
                );
                index++;
                flip = !flip;

                if (index < discover.length) {
                  const smallCards = discover.slice(index, index + 3);
                  sections.push(
                    <div
                      key={`small-group-${index}`}
                      className="grid grid-cols-3 gap-4"
                    >
                      {smallCards.map((item, i) => (
                        <SmallNewsCard
                          key={`small-${index + i}`}
                          item={item}
                        />
                      ))}
                    </div>,
                  );
                  index += 3;
                }
              }

              return sections;
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default DiscoverPage;
