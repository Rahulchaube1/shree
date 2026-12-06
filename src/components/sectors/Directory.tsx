'use client';
import { useState } from 'react';
import Link from 'next/link';
import { groups, sectors } from '@/lib/sectors/catalog';
import { sectorIntelligence } from '@/lib/sectors/intelligence';
import { classifySource, extractDomain } from '@/lib/sectors/trust';
import { ArrowRight, Search } from '@/components/brand/Icons';
import { SavedList } from './Saved';
import { SourceLogo } from './SourceBadge';

export default function Directory() {
  const [query, setQuery] = useState(''),
    [group, setGroup] = useState('All sectors');
  const totalTools = sectors.reduce((sum, s) => sum + s.modes.length, 0);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = sectors.filter((s) => {
    const intel = sectorIntelligence[s.slug];
    return (
      (group === 'All sectors' || s.group === group) &&
      terms.every((t) =>
        [
          s.name,
          s.summary,
          intel?.tagline || '',
          ...(intel?.painSolutions.map((p) => p.pain + ' ' + p.solution) || []),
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
            source-backed tools, interactive domain labs and real-world problem
            guides across {sectors.length} sectors.
          </p>
        </div>
        <img
          src="/brand/qknows/art/sectors.webp"
          alt=""
          width="220"
          height="145"
        />
      </header>
      <div className="qs-dir-controls">
        <label className="qs-dir-search">
          <Search size={20} />
          <input
            type="search"
            aria-label="Find a sector, problem or source"
            placeholder="Find a sector, pain point, tool or source (e.g. CVE, VIN, arXiv, XBRL, shrinkflation)"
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
