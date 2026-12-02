'use client';
import { useEffect, useState } from 'react';
// Desk controls share the parent finance URL. Reloads and copied links reopen the same market view.
export function useMarketParam<T extends string>(
  name: string,
  initial: T,
  accept: (v: string) => boolean,
) {
  const read = () => {
    const v =
      typeof window === 'undefined'
        ? null
        : new URLSearchParams(location.search).get(name);
    return v !== null && accept(v) ? (v as T) : initial;
  };
  const [value, set] = useState<T>(read);
  useEffect(() => {
    const sync = () => set(read());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
    // All callers pass stable validation rules for the lifetime of a desk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, initial]);
  function change(v: T) {
    if (!accept(v)) return;
    const url = new URL(window.location.href);
    if (v === initial) url.searchParams.delete(name);
    else url.searchParams.set(name, v);
    window.history.replaceState(window.history.state, '', url);
    set(v);
  }
  return [value, change] as const;
}
