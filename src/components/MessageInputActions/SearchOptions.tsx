'use client';

import { useEffect, useState, type RefObject } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Globe, ChevronDown, Check } from '@/components/brand/Icons';
import { useChat } from '@/lib/hooks/useChat';
import {
  publicDomain,
  defaultFilters,
  type SearchPeriod,
} from '@/lib/searchNotes';
import { sourcesList, MODES } from './options';

export default function SearchOptions({
  buttonRef,
  welcome,
}: {
  buttonRef: RefObject<HTMLButtonElement>;
  welcome: boolean;
}) {
  const {
    optimizationMode,
    setOptimizationMode,
    sources,
    setSources,
    searchFilters,
    setSearchFilters,
  } = useChat();
  const [sites, setSites] = useState(searchFilters.domains.join(', '));
  const [error, setError] = useState('');
  useEffect(() => {
    setSites(searchFilters.domains.join(', '));
    setError('');
  }, [searchFilters.domains]);
  const writing = sources.length === 1 && sources[0] === 'writing';
  const scoped =
    !writing &&
    (searchFilters.period !== 'any' || searchFilters.domains.length > 0);
  const label = writing
    ? 'Writing'
    : MODES.find((m) => m.key === optimizationMode)?.label || 'Quick search';
  function toggle(key: string) {
    if (key === 'writing') return setSources(writing ? ['web'] : ['writing']);
    const other = sources.filter((s) => s !== 'writing');
    const next = other.includes(key)
      ? other.filter((s) => s !== key)
      : [...other, key];
    setSources(next.length ? next : ['writing']);
  }
  function applySites() {
    const names = [
      ...new Set(
        sites
          .split(/[\s,]+/)
          .filter(Boolean)
          .map(publicDomain),
      ),
    ];
    if (names.length > 3 || names.some((v) => v === null)) {
      setError('Enter up to three website domains, such as nasa.gov.');
      return false;
    }
    setError('');
    const domains = names.filter((v): v is string => !!v);
    if (domains.join(',') !== searchFilters.domains.join(','))
      setSearchFilters({ ...searchFilters, domains });
    return true;
  }
  return (
    <Popover className="relative shrink-0">
      <PopoverButton
        type="button"
        ref={buttonRef}
        className="q-research-trigger"
        aria-label={
          'Search options, ' + label + (scoped ? ', filters applied' : '')
        }
        title="Search options"
      >
        <Globe size={15} />
        <span className="q-mode-full">{label}</span>
        <span className="q-mode-short" aria-hidden="true">
          {label.split(' ')[0]}
        </span>
        {scoped && <i aria-hidden="true" />}
        <ChevronDown size={12} />
      </PopoverButton>
      <PopoverPanel
        anchor={{ to: welcome ? 'bottom start' : 'top start', gap: 8 }}
        className="q-tools-popup q-search-options"
      >
        {({ close }) => (
          <>
            <label className="q-tool-mode">
              Answer mode
              <select
                aria-label="Answer mode"
                value={optimizationMode}
                onChange={(e) => setOptimizationMode(e.target.value)}
              >
                {MODES.map((m) => (
                  <option value={m.key} key={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Search in</legend>
              {sourcesList.map((s) => (
                <label key={s.key} title={s.description}>
                  {s.icon}
                  <span>{s.name}</span>
                  <input
                    type="checkbox"
                    checked={sources.includes(s.key)}
                    onChange={() => toggle(s.key)}
                  />
                  <Check size={15} aria-hidden="true" />
                </label>
              ))}
            </fieldset>
            {!writing && (
              <div className="q-source-limits">
                <label>
                  Published
                  <select
                    aria-label="Published"
                    value={searchFilters.period}
                    onChange={(e) =>
                      setSearchFilters({
                        ...searchFilters,
                        period: e.target.value as SearchPeriod,
                      })
                    }
                  >
                    <option value="any">Any time</option>
                    <option value="day">Past 24 hours</option>
                    <option value="week">Past 7 days</option>
                    <option value="month">Past 30 days</option>
                    <option value="year">Past year</option>
                  </select>
                </label>
                <label>
                  Limit to websites
                  <input
                    aria-invalid={!!error}
                    type="text"
                    autoComplete="off"
                    placeholder="e.g. nasa.gov, esa.int"
                    value={sites}
                    onChange={(e) => {
                      setSites(e.target.value);
                      setError('');
                    }}
                    onBlur={applySites}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (applySites()) close();
                      }
                    }}
                  />
                </label>
                <div className="q-domain-presets" aria-label="Trusted authority presets">
                  {[
                    ['Gov & Regulators', ['fda.gov', 'sec.gov', 'cdc.gov']],
                    ['Academic', ['arxiv.org', 'nature.com', 'nih.gov']],
                    ['Macro & IMF', ['imf.org', 'worldbank.org', 'fred.stlouisfed.org']],
                    ['Cyber & CVEs', ['cisa.gov', 'nist.gov', 'osv.dev']],
                  ].map(([name, list]) => (
                    <button
                      key={name as string}
                      type="button"
                      onClick={() => {
                        const domains = list as string[];
                        setSites(domains.join(', '));
                        setError('');
                        setSearchFilters({ ...searchFilters, domains });
                      }}
                    >
                      {name as string}
                    </button>
                  ))}
                </div>
                {error && <small role="alert">{error}</small>}
              </div>
            )}
            <div className="q-options-foot">
              {(scoped || error) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchFilters(defaultFilters);
                    setSites('');
                    setError('');
                  }}
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (writing || applySites()) close();
                }}
              >
                Done
              </button>
            </div>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
