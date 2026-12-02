'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Sectors, X } from '@/components/brand/Icons';
import { groups, sectors } from '@/lib/sectors/catalog';

export default function SectorNavigation({
  collapsed,
  active,
}: {
  collapsed: boolean;
  active: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [term, filter] = useState('');
  const base =
    'flex items-center rounded-lg text-[13.5px] text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-200/50 dark:hover:bg-[#383838]';
  function open(button: HTMLButtonElement) {
    const d = dialog.current;
    if (!d) return;
    const b = button.getBoundingClientRect(),
      height = Math.min(440, window.innerHeight - 32);
    d.style.left = b.right + 12 + 'px';
    d.style.top =
      Math.max(12, Math.min(b.top, window.innerHeight - height - 16)) + 'px';
    d.style.maxHeight = height + 'px';
    filter('');
    d.showModal();
  }
  return (
    <div
      className={
        'relative flex items-center rounded-lg ' +
        (active ? 'bg-light-200/85 dark:bg-[#383838]' : '')
      }
    >
      <Link
        href="/sectors"
        title={collapsed ? 'Sectors' : undefined}
        aria-current={active ? 'page' : undefined}
        className={
          base +
          ' flex-1 gap-2.5 ' +
          (collapsed ? 'justify-center p-2.5' : 'px-3 py-1.5')
        }
      >
        <Sectors size={17} />
        {!collapsed && 'Sectors'}
      </Link>
      {!collapsed && (
        <button
          type="button"
          title="Choose a sector"
          aria-label="Choose a sector"
          aria-haspopup="dialog"
          className="rounded-md px-2 py-1.5 hover:bg-light-200 dark:hover:bg-[#383838]"
          onClick={(e) => open(e.currentTarget)}
        >
          <ChevronDown size={13} />
        </button>
      )}
      <dialog
        ref={dialog}
        aria-label="Choose a sector"
        className="fixed m-0 w-[270px] overflow-auto rounded-xl border border-light-200 p-3 shadow-xl bg-light-secondary text-pplx-ink dark:bg-dark-secondary dark:border-dark-200 dark:text-pplx-offwhite backdrop:bg-transparent"
        onClick={(e) => {
          if (e.target === dialog.current) {
            const b = dialog.current.getBoundingClientRect();
            if (
              e.clientX < b.left ||
              e.clientX > b.right ||
              e.clientY < b.top ||
              e.clientY > b.bottom
            )
              dialog.current.close();
          }
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <Link
            href="/sectors"
            className="text-sm font-medium"
            onClick={() => dialog.current?.close()}
          >
            Browse all sectors
          </Link>
          <button
            aria-label="Close sector menu"
            onClick={() => dialog.current?.close()}
            className="p-1"
          >
            <X size={15} />
          </button>
        </div>
        <input
          type="search"
          autoFocus
          aria-label="Filter sector menu"
          placeholder="Find a sector"
          className="w-full rounded-md border border-light-200 dark:border-dark-200 bg-transparent px-2 py-1.5 text-sm"
          value={term}
          onChange={(e) => filter(e.target.value)}
        />
        {groups.map((g) => {
          const items = sectors.filter(
            (s) =>
              s.group === g &&
              s.name.toLowerCase().includes(term.trim().toLowerCase()),
          );
          return (
            items.length > 0 && (
              <section key={g} className="mt-3">
                <h2 className="text-xs text-pplx-muted-light dark:text-pplx-muted-dark mb-1">
                  {g}
                </h2>
                {items.map((s) => (
                  <Link
                    key={s.slug}
                    prefetch={false}
                    href={'/sectors/' + s.slug}
                    onClick={() => dialog.current?.close()}
                    className={base + ' gap-2 px-2 py-1.5'}
                  >
                    <img
                      src={'/brand/qknows/sectors/' + s.slug + '-icon.webp'}
                      width={17}
                      height={17}
                      alt=""
                    />
                    {s.name}
                  </Link>
                ))}
              </section>
            )
          );
        })}
        {term &&
          !sectors.some((s) =>
            s.name.toLowerCase().includes(term.trim().toLowerCase()),
          ) && <p className="py-3 text-sm">No matching sectors.</p>}
      </dialog>
    </div>
  );
}
