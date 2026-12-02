'use client';
import { useEffect, useRef, useState } from 'react';
import type { Feed } from '@/lib/discover/model';

export function useNews(query: string | null) {
  const [current, setCurrent] = useState<{ query: string; feed: Feed } | null>(
    null,
  );
  const [pending, setPending] = useState<Feed | null>(null),
    [failure, setFailure] = useState(''),
    [loading, setLoading] = useState(false);
  const visible = useRef<Feed | null>(null),
    refresh = useRef<() => void>(() => {});
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    visible.current = null;
    setPending(null);
    setFailure('');
    setLoading(Boolean(query));
    if (query === null) {
      refresh.current = () => {};
      return;
    }
    const path = query;
    function show(feed: Feed) {
      visible.current = feed;
      setCurrent({ query: path, feed });
      setPending(null);
    }
    async function read(manual: boolean) {
      if (running || (!manual && document.hidden)) return;
      running = true;
      if (manual) setLoading(true);
      try {
        const res = await fetch('/api/discover?' + path, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) throw Error();
        const feed: Feed = await res.json();
        if (controller.signal.aborted) return;
        setFailure('');
        const old = visible.current,
          ids = new Set(old?.blogs.map((a) => a.id));
        if (!manual && old && feed.blogs.some((a) => !ids.has(a.id))) {
          setPending(feed);
        } else show(feed);
      } catch {
        if (!controller.signal.aborted)
          setFailure('News could not be refreshed.');
      } finally {
        running = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    refresh.current = () => void read(true);
    void read(true);
    const onVisible = () => {
        if (!document.hidden) void read(false);
      },
      timer = setInterval(onVisible, 90000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [query]);
  return {
    feed: current?.query === query ? current.feed : null,
    pending,
    loading,
    failure,
    refresh: () => refresh.current(),
    apply: () => {
      if (pending && query !== null) {
        visible.current = pending;
        setCurrent({ query, feed: pending });
        setPending(null);
      }
    },
  };
}
