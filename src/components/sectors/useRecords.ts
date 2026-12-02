'use client';
import { useEffect, useState } from 'react';
import type { Results } from '@/lib/sectors/types';
type Load = { key: string; data?: Results; error?: string; busy: boolean };
export function useRecords(endpoint: string, seconds: number) {
  const [state, setState] = useState<Load>({ key: '', busy: true }),
    [nonce, setNonce] = useState(0);
  useEffect(() => {
    let disposed = false,
      controller: AbortController | null = null;
    async function run() {
      if (controller || disposed) return;
      controller = new AbortController();
      setState((prev) => ({
        key: endpoint,
        data: prev.key === endpoint ? prev.data : undefined,
        busy: true,
      }));
      try {
        const r = await fetch(endpoint, {
            signal: controller.signal,
            cache: 'no-store',
          }),
          data = await r.json();
        if (!r.ok || !Array.isArray(data.items))
          throw Error(data.message || 'Records could not be loaded.');
        if (!disposed) setState({ key: endpoint, data, busy: false });
      } catch (e) {
        if (!disposed)
          setState((prev) => ({
            key: endpoint,
            data: prev.key === endpoint ? prev.data : undefined,
            error:
              e instanceof Error ? e.message : 'The source is unavailable.',
            busy: false,
          }));
      } finally {
        controller = null;
      }
    }
    void run();
    const timer = seconds
      ? window.setInterval(() => {
          if (!document.hidden) void run();
        }, seconds * 1000)
      : undefined;
    const visible = () => {
      if (!document.hidden && seconds) void run();
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [endpoint, seconds, nonce]);
  return {
    state:
      state.key === endpoint ? state : ({ key: endpoint, busy: true } as Load),
    refresh: () => setNonce((i) => i + 1),
  };
}
