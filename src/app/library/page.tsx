'use client';

import DeleteChat from '@/components/DeleteChat';
import { formatTimeDifference } from '@/lib/utils';
import {
  ClockIcon,
  FileText,
  Globe2Icon,
  Library,
  Plus,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

export interface Chat {
  id: string;
  title: string;
  createdAt: string;
  sources: string[];
  files: { fileId: string; name: string }[];
}

const LibraryPage = () => {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchChats = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/chats`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });
        const data = await res.json();
        setChats(data.chats || []);
      } catch {
        setChats([]);
      } finally {
        setLoading(false);
      }
    };

    fetchChats();
  }, []);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.sources.some((s) => s.toLowerCase().includes(q)),
    );
  }, [chats, searchQuery]);

  return (
    <div className="pb-28 lg:pb-12">
      {/* Perplexity Library Header */}
      <div className="pt-8 pb-5 border-b border-light-200 dark:border-dark-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Library
              size={25}
              className="text-pplx-teal dark:text-pplx-cyan shrink-0"
            />
            <div>
              <h1 className="text-[32px] sm:text-[36px] font-normal tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite font-serif leading-none">
                Library
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark tabular-nums">
              {loading
                ? 'Loading...'
                : `${chats.length} ${chats.length === 1 ? 'Thread' : 'Threads'}`}
            </span>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover text-[13px] font-medium transition-colors"
            >
              <Plus size={15} />
              <span>New Thread</span>
            </a>
          </div>
        </div>

        {/* Instant Thread Search Bar */}
        <div className="relative mt-5">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-pplx-muted-light dark:text-pplx-muted-dark"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your threads..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite placeholder:text-pplx-muted-light dark:placeholder:text-pplx-muted-dark focus:outline-none focus:border-pplx-teal/60 dark:focus:border-pplx-cyan/60 transition-colors"
          />
        </div>
      </div>

      {/* Threads List */}
      {loading ? (
        <div className="pt-6 space-y-3 animate-pulse">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-xl bg-light-secondary dark:bg-[#303030] border border-light-200 dark:border-dark-200"
            />
          ))}
        </div>
      ) : filteredChats.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[52vh] text-center px-4">
          <div className="flex items-center justify-center w-12 h-12 rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] mb-3">
            <Library
              size={22}
              className="text-pplx-teal dark:text-pplx-cyan"
            />
          </div>
          <p className="text-[15px] font-medium text-pplx-ink dark:text-pplx-offwhite">
            {searchQuery ? 'No matching threads' : 'No threads yet'}
          </p>
          <p className="mt-1 text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
            {searchQuery ? (
              'Try a different keyword to search your Library.'
            ) : (
              <>
                <a
                  href="/"
                  className="text-pplx-teal dark:text-pplx-cyan hover:underline font-medium"
                >
                  Start a new thread
                </a>{' '}
                and your research history will appear here.
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="pt-5">
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 overflow-hidden bg-white dark:bg-[#303030] divide-y divide-light-200/80 dark:divide-dark-200/80">
            {filteredChats.map((chat) => {
              const sourcesLabel =
                chat.sources.length === 0
                  ? null
                  : chat.sources.length <= 2
                    ? chat.sources
                        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
                        .join(', ')
                    : `${chat.sources
                        .slice(0, 2)
                        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
                        .join(', ')} + ${chat.sources.length - 2}`;

              return (
                <div
                  key={chat.id}
                  className="group flex flex-col gap-2 px-5 py-4 hover:bg-light-secondary/60 dark:hover:bg-[#383838] transition-colors duration-150"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/c/${chat.id}`}
                      className="flex-1 text-pplx-ink dark:text-pplx-offwhite text-[15.5px] font-medium leading-snug line-clamp-2 group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors"
                      title={chat.title}
                    >
                      {chat.title}
                    </Link>
                    <div className="pt-0.5 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity">
                      <DeleteChat
                        chatId={chat.id}
                        chats={chats}
                        setChats={setChats}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-pplx-muted-light dark:text-pplx-muted-dark">
                    <span className="inline-flex items-center gap-1 text-[12px]">
                      <ClockIcon size={12.5} />
                      {formatTimeDifference(new Date(), chat.createdAt)} ago
                    </span>

                    {sourcesLabel && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] bg-light-secondary dark:bg-[#212121] border border-light-200 dark:border-dark-200 rounded-full px-2.5 py-0.5">
                        <Globe2Icon size={11.5} className="text-pplx-teal dark:text-pplx-cyan" />
                        {sourcesLabel}
                      </span>
                    )}
                    {chat.files.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] bg-light-secondary dark:bg-[#212121] border border-light-200 dark:border-dark-200 rounded-full px-2.5 py-0.5">
                        <FileText size={11.5} className="text-pplx-teal dark:text-pplx-cyan" />
                        {chat.files.length}{' '}
                        {chat.files.length === 1 ? 'file' : 'files'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default LibraryPage;
