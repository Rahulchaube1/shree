'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { sectorBySlug } from '@/lib/sectors/catalog';
import { accountStorage } from '@/lib/account/browser';
import { Bookmark, Trash2 } from '@/components/brand/Icons';
type Saved = { href: string; label: string; sector: string };
const key = 'sector-saved-searches';
function read(): Saved[] {
  try {
    const a = JSON.parse(accountStorage.getItem(key) || '[]');
    return Array.isArray(a)
      ? a
          .filter(
            (s: Saved) =>
              s &&
              sectorBySlug(s.sector) &&
              typeof s.label === 'string' &&
              typeof s.href === 'string' &&
              s.href.split('?')[0] === '/sectors/' + s.sector,
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
function useSaved() {
  const [items, set] = useState<Saved[]>([]),
    [error, setError] = useState(false);
  useEffect(() => {
    const sync = () => set(read());
    sync();
    window.addEventListener('qknows-sector-saves', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('qknows-sector-saves', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  function toggle(item: Saved) {
    try {
      const current = read(),
        has = current.some((x) => x.href === item.href),
        next = has
          ? current.filter((x) => x.href !== item.href)
          : [item, ...current].slice(0, 50);
      accountStorage.setItem(key, JSON.stringify(next));
      set(next);
      setError(false);
      window.dispatchEvent(new Event('qknows-sector-saves'));
    } catch {
      setError(true);
    }
  }
  return { items, toggle, error };
}
export function SaveSearch({ item }: { item: Saved }) {
  const { items, toggle, error } = useSaved(),
    saved = items.some((x) => x.href === item.href);
  return (
    <>
      <button
        className="qs-action"
        type="button"
        aria-pressed={saved}
        onClick={() => toggle(item)}
      >
        <Bookmark size={17} />
        {saved ? 'Saved search' : 'Save search'}
      </button>
      {error && <span role="status">Device storage is unavailable.</span>}
    </>
  );
}
export function SavedList() {
  const { items, toggle, error } = useSaved();
  if (!items.length) return null;
  return (
    <section className="qs-saved">
      <h2>Saved searches</h2>
      <span className="qs-muted">On this device</span>
      <div className="qs-bookmarks">
        {items.map((x) => (
          <div key={x.href}>
            <Link href={x.href}>{x.label}</Link>
            <button
              type="button"
              aria-label={'Remove ' + x.label}
              onClick={() => toggle(x)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      {error && <p role="status">Device storage is unavailable.</p>}
    </section>
  );
}
