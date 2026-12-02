'use client';

import { accountStorage } from '@/lib/account/browser';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  Compass,
  Library,
  Search,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  MessageSquareText,
  LineChart,
  Sectors,
  Layers,
  Clapperboard,
  Clock4,
  BookOpenText,
} from '@/components/brand/Icons';
import Link from 'next/link';
import { usePathname, useSelectedLayoutSegments } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import Layout from './Layout';
import SectorNavigation from './sectors/SectorNavigation';
import SettingsButton from './Settings/SettingsButton';
import { QknowWordmark } from './PerplexityLogo';

interface SidebarChat {
  id: string;
  title: string;
  createdAt: string;
}

const Sidebar = ({ children, name }: { children: React.ReactNode; name:string }) => {
  const segments = useSelectedLayoutSegments();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const menuRef = React.useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (e: PointerEvent | KeyboardEvent) => {
      const menu = menuRef.current;
      if(!menu?.open) return;
      if(e instanceof KeyboardEvent) {if(e.key === 'Escape') {menu.open=false;menu.querySelector('summary')?.focus();}}
      else if(e.target instanceof Node && !menu.contains(e.target)) menu.open=false;
    };
    document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',dismiss);
    return () => {document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',dismiss);};
  },[]);
  const [recentChats, setRecentChats] = useState<SidebarChat[]>([]);

  useEffect(() => {
    setMounted(true);
    const saved = accountStorage.getItem('qknow_sidebar_collapsed');
    if (saved === 'true') setCollapsed(true);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      accountStorage.setItem('qknow_sidebar_collapsed', String(next));
      return next;
    });
  };

  const fetchRecentChats = useCallback(async () => {
    try {
      const res = await fetch('/api/chats');
      if (!res.ok) return;
      const data = await res.json();
      setRecentChats((data.chats || []).slice(0, 6));
    } catch {
      // ignore sidebar fetch errors
    }
  }, []);

  useEffect(() => {
    fetchRecentChats();
    const handler = () => fetchRecentChats();
    window.addEventListener('chats-updated', handler);
    return () => window.removeEventListener('chats-updated', handler);
  }, [fetchRecentChats, pathname]);

  // Ctrl+I / Cmd+K new thread shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        (e.key.toLowerCase() === 'i' || e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault();
        window.location.href = '/';
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    accountStorage.setItem('theme', next);
    window.dispatchEvent(new Event('client-config-changed'));
  };

  const navLinks = [
    {
      icon: Search,
      href: '/',
      active: segments.length === 0 || segments.includes('c'),
      label: 'Home',
      mobile: true,
    },
    {
      icon: Compass,
      href: '/discover',
      active: segments.includes('discover'),
      label: 'Discover',
      mobile: true,
    },
    {
      icon: LineChart,
      href: '/finance',
      active: segments.includes('finance'),
      label: 'Finance',
      mobile: true,
    },
    {
      icon: Sectors,
      href: '/sectors',
      active: segments.includes('sectors'),
      label: 'Sectors',
      mobile: true,
    },
    {
      icon: Layers,
      href: '/spaces',
      active: segments.includes('spaces'),
      label: 'Spaces',
      mobile: false,
    },
    {
      icon: Clapperboard,
      href: '/studio',
      active: segments.includes('studio'),
      label: 'Studio',
      badge: 'AI',
      mobile: true,
    },
    {
      icon: Clock4,
      href: '/tasks',
      active: segments.includes('tasks'),
      label: 'Tasks',
      mobile: false,
    },
    {
      icon: BookOpenText,
      href: '/pages',
      active: segments.includes('pages'),
      label: 'Pages',
      mobile: false,
    },
    {
      icon: Library,
      href: '/library',
      active: segments.includes('library'),
      label: 'Library',
      mobile: true,
    },
  ];

  return (
    <div className="q-app-shell min-h-screen bg-light-primary dark:bg-dark-primary" data-collapsed={collapsed}>
      {/* Desktop Left Sidebar — Collapsible Qknows Rail */}
      <aside
        className={cn(
          'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:flex lg:flex-col border-r border-light-200 dark:border-dark-200 bg-[#f9f9f9] dark:bg-[#171717]',
          collapsed ? 'lg:w-[68px]' : 'lg:w-[228px]',
        )}
      >
        <div className="flex h-full flex-col justify-between overflow-hidden px-3 py-4">
          {/* Top Brand + New Thread + Nav */}
          <div className="flex flex-col min-h-0 flex-1">
            {/* Brand Header */}
            <div
              className={cn(
                'flex items-center mb-4 px-1',
                collapsed ? 'justify-center' : 'justify-between',
              )}
            >
              <a
                href="/"
                className="flex items-center hover:opacity-85 transition-opacity"
                title="Qknows home" aria-label="Qknows home"
              >
                <QknowWordmark collapsed={collapsed} size="md" />
              </a>
              {!collapsed && (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Collapse sidebar"
                  className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:bg-light-200/70 dark:hover:bg-dark-200 transition-colors"
                >
                  <PanelLeftClose size={16} />
                </button>
              )}
            </div>

            {collapsed && (
              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expand sidebar"
                className="mx-auto mb-3 p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:bg-light-200/70 dark:hover:bg-dark-200 transition-colors"
              >
                <PanelLeftOpen size={16} />
              </button>
            )}

            {/* New Thread Button */}
            <a
              href="/"
              title="New Thread (Ctrl+I)"
              className={cn(
                'group flex items-center rounded-full border border-light-200 dark:border-dark-200 bg-white dark:bg-[#212121] hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 transition-all duration-150 mb-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]',
                collapsed
                  ? 'justify-center w-10 h-10 mx-auto'
                  : 'justify-between px-3.5 py-2 w-full',
              )}
            >
              <span className="flex items-center gap-2 text-[13px] font-medium text-pplx-ink/85 dark:text-pplx-offwhite/90 group-hover:text-pplx-ink dark:group-hover:text-white">
                <Plus size={15} className="text-pplx-teal dark:text-pplx-cyan" />
                {!collapsed && <span>New Thread</span>}
              </span>
              {!collapsed && (
                <span className="flex items-center gap-0.5 text-[10px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark">
                  <kbd className="px-1.5 py-0.5 rounded border border-light-200 dark:border-dark-200 bg-light-secondary dark:bg-[#383838] font-sans">
                    Ctrl
                  </kbd>
                  <kbd className="px-1.5 py-0.5 rounded border border-light-200 dark:border-dark-200 bg-light-secondary dark:bg-[#383838] font-sans">
                    I
                  </kbd>
                </span>
              )}
            </a>

            {/* Main Nav Links */}
            <nav className="flex flex-col space-y-0.5">
              {navLinks.map((link, i) => link.href === '/sectors' ? (
                <SectorNavigation key={link.href} active={link.active} collapsed={collapsed} />
              ) : (
                <Link
                  key={i}
                  href={link.href}
                  title={collapsed ? link.label : undefined}
                  className={cn(
                    'group relative flex items-center rounded-lg transition-colors duration-150',
                    collapsed
                      ? 'justify-center p-2.5'
                      : 'justify-between px-3 py-1.5 text-[13.5px]',
                    link.active
                      ? 'bg-light-200/85 dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite font-medium'
                      : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-200/50 dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <link.icon
                      size={17}
                      strokeWidth={link.active ? 2.1 : 1.75}
                      className={cn(
                        'shrink-0 transition-colors',
                        link.active
                          ? 'text-pplx-teal dark:text-pplx-cyan'
                          : 'text-pplx-muted-light dark:text-pplx-muted-dark group-hover:text-pplx-ink dark:group-hover:text-pplx-offwhite',
                      )}
                    />
                    {!collapsed && <span className="truncate">{link.label}</span>}
                  </span>
                  {!collapsed && link.badge && (
                    <span className="px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider rounded-full bg-pplx-teal/12 dark:bg-pplx-cyan/18 text-pplx-teal dark:text-pplx-cyan">
                      {link.badge}
                    </span>
                  )}
                </Link>
              ))}
            </nav>

            {/* Recent Threads List inside Expanded Sidebar */}
            {!collapsed && recentChats.length > 0 && (
              <div className="mt-4 pt-3.5 border-t border-light-200/80 dark:border-dark-200/80 flex flex-col min-h-0 flex-1 overflow-hidden">
                <div className="flex items-center justify-between px-3 mb-1.5">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                    Recent
                  </span>
                  <Link
                    href="/library"
                    className="text-[11px] text-pplx-teal dark:text-pplx-cyan hover:underline"
                  >
                    All
                  </Link>
                </div>
                <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
                  {recentChats.map((chat) => {
                    const isCurrent = pathname === `/c/${chat.id}`;
                    return (
                      <Link
                        key={chat.id}
                        href={`/c/${chat.id}`}
                        className={cn(
                          'flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12.5px] transition-colors truncate',
                          isCurrent
                            ? 'bg-light-200/80 dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite font-medium'
                            : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:bg-light-200/50 dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                        )}
                        title={chat.title}
                      >
                        <MessageSquareText
                          size={12.5}
                          className="shrink-0 opacity-60"
                        />
                        <span className="truncate">{chat.title}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Dock: Theme Toggle + Settings */}
          <div className="pt-3 mt-3 border-t border-light-200/80 dark:border-dark-200/80 flex flex-col gap-1">
            {mounted && (
              <button
                type="button"
                onClick={handleToggleTheme}
                title={
                  resolvedTheme === 'dark'
                    ? 'Switch to Light mode'
                    : 'Switch to Dark mode'
                }
                className={cn(
                  'flex items-center rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite hover:bg-light-200/60 dark:hover:bg-[#383838] transition-colors',
                  collapsed
                    ? 'justify-center p-2.5'
                    : 'gap-3 px-3 py-2 text-[13px] w-full',
                )}
              >
                {resolvedTheme === 'dark' ? (
                  <Sun size={17} />
                ) : (
                  <Moon size={17} />
                )}
                {!collapsed && (
                  <span>
                    {resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                  </span>
                )}
              </button>
            )}

            <SettingsButton collapsed={collapsed} />
            <form className="q-account" action="/api/account/logout" method="post">
              {!collapsed && <span title={name}>{name}</span>}
              <button aria-label="Sign out of Qknows" title="Sign out of Qknows">{collapsed ? <ArrowRight size={18} /> : 'Sign out'}</button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav aria-label="Mobile navigation" className="q-mobile-nav fixed bottom-0 inset-x-0 z-50 bg-light-secondary/95 dark:bg-dark-secondary/95 backdrop-blur-md border-t border-light-200 dark:border-dark-200 lg:hidden">
        {navLinks
          .filter((l) => l.mobile && l.href !== '/studio' && l.href !== '/library')
          .map((link, i) => (
            <Link
              href={link.href}
              key={i}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 min-w-0 flex-1 py-1 px-1 rounded-lg transition-colors',
                link.active
                  ? 'text-pplx-teal dark:text-pplx-cyan font-medium'
                  : 'text-pplx-muted-light dark:text-pplx-muted-dark',
              )}
            >
              {link.active && (
                <span className="absolute -top-2 h-0.5 w-7 rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
              )}
              <link.icon size={19} strokeWidth={link.active ? 2.2 : 1.75} />
              <span className="text-[10.5px]">{link.label}</span>
            </Link>
          ))}
      <details ref={menuRef} className="q-mobile-menu"><summary><span aria-hidden="true">•••</span>Menu</summary><div><QknowWordmark size="sm"/>
        {navLinks.map(link=><Link key={link.href} href={link.href} onClick={e=>e.currentTarget.closest('details')?.removeAttribute('open')}><link.icon size={20} /> {link.label}</Link>)}
        <form action="/api/account/logout" method="post"><span>{name}</span><button>Sign out</button></form>
      </div></details>
      </nav>
      <Layout wide={pathname === '/finance' || pathname.startsWith('/sectors')}>{children}</Layout>
    </div>
  );
};

export default Sidebar;
