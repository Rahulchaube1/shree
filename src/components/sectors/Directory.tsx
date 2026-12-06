'use client';
import { useState } from 'react';
import Link from 'next/link';
import { groups, sectors } from '@/lib/sectors/catalog';
import { ArrowRight, Search } from '@/components/brand/Icons';
import { SavedList } from './Saved';

export default function Directory() {
  const [query, setQuery] = useState(''),
    [group, setGroup] = useState('All sectors');
  const totalTools = sectors.reduce((sum, s) => sum + s.modes.length, 0);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = sectors.filter(
    (s) =>
      (group === 'All sectors' || s.group === group) &&
      terms.every((t) =>
        [
          s.name,
          s.summary,
          ...s.modes.map((m) => m.label + ' ' + m.source + ' ' + m.note),
        ]
          .join(' ')
          .toLowerCase()
          .includes(t),
      ),
  );
  return (
    <div className="qs-page qs-directory">
      <header className="qs-dir-hero">
        <div>
          <p className="qs-kicker">Qknows</p>
          <h1>Sectors</h1>
          <p>
            Find the right source for your question. Explore {totalTools} live,
            source-backed tools across {sectors.length} sectors — from SEC XBRL
            filings and CISA CVEs to arXiv preprints, crash ratings and grid
            carbon intensity.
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
            aria-label="Find a sector or source"
            placeholder="Find a sector, tool or source (e.g. CVE, VIN, arXiv, XBRL, flood)"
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
                              {s.modes.length} tools
                            </span>
                          </div>
                          <p>
                            {s.modes
                              .map((m) => m.label)
                              .slice(0, 4)
                              .join(' · ')}
                          </p>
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
