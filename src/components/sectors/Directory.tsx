'use client';
import { useState } from 'react';
import Link from 'next/link';
import { groups, sectors } from '@/lib/sectors/catalog';
import { sectorIntelligence } from '@/lib/sectors/intelligence';
import { sectorPlaybooks } from '@/lib/sectors/playbooks';
import { classifySource, extractDomain } from '@/lib/sectors/trust';
import { ArrowRight, Search } from '@/components/brand/Icons';
import { SavedList } from './Saved';
import { SourceLogo } from './SourceBadge';

const intentFilters: { id: string; label: string; slugs?: string[] }[] = [
  { id: 'all', label: 'All 24 sectors' },
  {
    id: 'safety',
    label: 'Safety & recalls',
    slugs: ['health', 'shopping', 'automotive', 'food', 'weather', 'environment'],
  },
  {
    id: 'markets',
    label: 'Markets & macro',
    slugs: ['business', 'economics', 'real-estate', 'energy', 'agriculture', 'careers'],
  },
  {
    id: 'tech',
    label: 'Tech, AI & security',
    slugs: ['technology', 'developer', 'science', 'space', 'academic'],
  },
  {
    id: 'civic',
    label: 'Law, news & gov',
    slugs: ['legal', 'government', 'news', 'education'],
  },
  {
    id: 'life',
    label: 'Travel & culture',
    slugs: ['travel', 'sports', 'entertainment', 'food', 'shopping'],
  },
];

export default function Directory() {
  const [query, setQuery] = useState(''),
    [group, setGroup] = useState('All sectors'),
    [intent, setIntent] = useState('all');
  const totalTools = sectors.reduce((sum, s) => sum + s.modes.length, 0);
  const totalWorkflows = Object.values(sectorPlaybooks).reduce(
    (sum, p) => sum + p.workflows.length,
    0,
  );
  const totalGlossary = Object.values(sectorPlaybooks).reduce(
    (sum, p) => sum + p.glossary.length,
    0,
  );
  const activeIntent = intentFilters.find((f) => f.id === intent);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = sectors.filter((s) => {
    const intel = sectorIntelligence[s.slug];
    const pb = sectorPlaybooks[s.slug];
    return (
      (group === 'All sectors' || s.group === group) &&
      (!activeIntent?.slugs || activeIntent.slugs.includes(s.slug)) &&
      terms.every((t) =>
        [
          s.name,
          s.summary,
          intel?.tagline || '',
          ...(intel?.painSolutions.map((p) => p.pain + ' ' + p.solution) || []),
          ...(pb?.glossary.map((g) => g.term + ' ' + g.meaning) || []),
          ...s.modes.map((m) => m.label + ' ' + m.source + ' ' + m.note),
        ]
          .join(' ')
          .toLowerCase()
          .includes(t),
      )
    );
  });
  return (
    <div className="qs-page qs-directory">
      <header className="qs-dir-hero">
        <div>
          <p className="qs-kicker">Qknows · Verified primary sources</p>
          <h1>Sectors</h1>
          <p>
            Find the right source for your question. Explore {totalTools} live,
            source-backed tools, {sectors.length} interactive domain labs,{' '}
            {totalWorkflows} analyst playbooks and {totalGlossary} verified
            glossary definitions across {sectors.length} sectors.
          </p>
        </div>
        <img
          src="/brand/qknows/art/sectors.webp"
          alt=""
          width="220"
          height="145"
        />
      </header>
      <div className="qs-dir-stats" aria-label="Sectors coverage">
        <div><strong>{sectors.length}</strong><span>Sectors</span></div>
        <div><strong>{totalTools}</strong><span>Live tools</span></div>
        <div><strong>{sectors.length}</strong><span>Interactive labs</span></div>
        <div><strong>{totalWorkflows}</strong><span>Playbooks</span></div>
        <div><strong>{totalGlossary}</strong><span>Glossary terms</span></div>
      </div>
      <div className="qs-intent-bar" role="group" aria-label="Filter by research intent">
        {intentFilters.map((f) => (
          <button
            key={f.id}
            type="button"
            className={intent === f.id ? 'qs-tab-active' : ''}
            aria-pressed={intent === f.id}
            onClick={() => setIntent(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="qs-dir-controls">
        <label className="qs-dir-search">
          <Search size={20} />
          <input
            type="search"
            aria-label="Find a sector, problem, glossary term or source"
            placeholder="Search sectors, pain points, tools or terms (e.g. shortage, NVD, IMF, GloFAS, VIN, XBRL)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="qs-group">
          <span className="sr-only">Sector group</span>
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            {['All sectors', ...groups].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>
      <SavedList />
      {groups.map((g) => {
        const found = matches.filter((s) => s.group === g);
        return (
          found.length > 0 && (
            <section key={g} className="qs-dir-group">
              <h2>{g}</h2>
              <div className="qs-dir-grid">
                {found.map((s) => {
                  const matchingModes = terms.length
                    ? s.modes.filter((m) =>
                        terms.some((t) =>
                          (m.label + ' ' + m.source + ' ' + m.note)
                            .toLowerCase()
                            .includes(t),
                        ),
                      )
                    : [];
                  const seenDomains = new Set<string>();
                  const logos: { source: string; domain: string }[] = [];
                  let hasVerified = false;
                  for (const m of s.modes) {
                    const domain = extractDomain(undefined, m.source);
                    if (classifySource(undefined, m.source).verified)
                      hasVerified = true;
                    if (domain && !seenDomains.has(domain)) {
                      seenDomains.add(domain);
                      logos.push({ source: m.source, domain });
                    }
                  }
                  return (
                    <div key={s.slug} className="qs-sector-card">
                      <Link
                        href={'/sectors/' + s.slug}
                        prefetch={false}
                        className="qs-sector-link"
                      >
                        <img
                          src={'/brand/qknows/sectors/' + s.slug + '-icon.webp'}
                          width="36"
                          height="36"
                          alt=""
                        />
                        <div>
                          <div className="qs-sector-title-row">
                            <h3>{s.name}</h3>
                            <span className="qs-tool-count">
                              {hasVerified && (
                                <img
                                  src="/brand/qknows/verified.webp"
                                  width="13"
                                  height="13"
                                  alt="Verified primary sources"
                                  title="Backed by verified official or primary institutional sources"
                                />
                              )}
                              {s.modes.length} tools
                            </span>
                          </div>
                          <p>
                            {s.modes
                              .map((m) => m.label)
                              .slice(0, 4)
                              .join(' · ')}
                          </p>
                          {logos.length > 0 && (
                            <div
                              className="qs-dir-logos"
                              aria-label="Primary sources"
                            >
                              {logos.slice(0, 5).map((l) => (
                                <SourceLogo
                                  key={l.domain}
                                  source={l.source}
                                  size={15}
                                />
                              ))}
                              {logos.length > 5 && (
                                <span>+{logos.length - 5}</span>
                              )}
                            </div>
                          )}
                        </div>
                        <ArrowRight size={15} />
                      </Link>
                      {matchingModes.length > 0 && (
                        <div className="qs-tool-pills">
                          {matchingModes.slice(0, 3).map((m) => (
                            <Link
                              key={m.id}
                              href={'/sectors/' + s.slug + '?tool=' + m.id}
                              prefetch={false}
                            >
                              {m.label} ↗
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )
        );
      })}
      {!matches.length && (
        <div className="qs-empty">
          <h2>No matching sector</h2>
          <button
            className="qs-action"
            onClick={() => {
              setGroup('All sectors');
              setIntent('all');
              setQuery('');
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
