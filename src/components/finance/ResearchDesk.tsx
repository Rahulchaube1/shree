'use client';
import { useState } from 'react';
import { ShieldCheck } from '@/components/brand/Icons';
import { agencies, type Agency, type Release } from '@/lib/finance/insights';
import { endpoint, Load, useMarket } from './data';
import { Source } from './FinancePanels';
import FinanceResearch from './FinanceResearch';
import Discussion from './Discussion';
import SourceReceipt from '../SourceReceipt';

export function OfficialWire() {
  const state = useMarket<{ items: Release[]; missing: Agency[] }>(
    endpoint('wire'),
    300000,
  );
  const [agency, setAgency] = useState(''),
    [days, setDays] = useState(30),
    [search, setSearch] = useState(''),
    [count, setCount] = useState(10);
  const items = state.data?.items.filter(
    (r) =>
      (!agency || r.agency === agency) &&
      Date.parse(r.date.slice(0, 10)) >=
        Date.parse(new Date().toISOString().slice(0, 10)) -
          (days - 1) * 86400000 &&
      r.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h2>Official releases</h2>
        {items && <small>{items.length} releases</small>}
      </div>
      <div className="f-inline f-desk-controls">
        <label>
          Publisher
          <select
            aria-label="Publisher"
            value={agency}
            onChange={(e) => {
              setAgency(e.target.value);
              setCount(10);
            }}
          >
            <option value="">All publishers</option>
            {Object.entries(agencies).map(([id, a]) => (
              <option key={id} value={id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Published within
          <select
            aria-label="Published within"
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
              setCount(10);
            }}
          >
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
          </select>
        </label>
        <label>
          Filter releases
          <input
            type="search"
            placeholder="Topic or keyword"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCount(10);
            }}
          />
        </label>
      </div>
      <Load state={state}>official releases</Load>
      {state.data?.missing.length ? (
        <p className="f-notice">
          Feeds currently unavailable for{' '}
          {state.data.missing.map((s) => agencies[s].name).join(', ')}.
        </p>
      ) : null}
      {items && (
        <>
          {items.length ? (
            <ul className="f-news f-wire">
              {items.slice(0, count).map((r) => (
                <li key={r.url}>
                  <small>
                    {r.publisher} ·{' '}
                    {r.date.length === 10
                      ? r.date
                      : new Date(r.date).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                  </small>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title}
                  </a>
                  <SourceReceipt evidence={r.receipt} />
                  <Discussion article={r.url} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="f-empty">
              No releases in the current feeds match these filters.
            </p>
          )}
          {!!items.length && (
            <details className="ft-study">
              <summary>Ask about these releases</summary>
              <FinanceResearch
                key={agency + days + search}
                symbol="official releases"
                context={{
                  snapshot: {
                    releases: items
                      .slice(0, 8)
                      .map(({ publisher, date, title, url }) => ({
                        publisher,
                        date,
                        title,
                        url,
                      })),
                  },
                  links: items
                    .slice(0, 3)
                    .map((r) => ({
                      url: r.url,
                      title: r.publisher + ' · ' + r.title,
                    })),
                  prompts: [
                    'What did these institutions announce?',
                    'Which dates and original sources support the summary?',
                  ],
                }}
              />
            </details>
          )}
          {items.length > count && (
            <button className="f-ghost" onClick={() => setCount(count + 15)}>
              Show more releases
            </button>
          )}
        </>
      )}
    </section>
  );
}
const resources = [
  [
    'Company filings',
    'United States',
    'SEC EDGAR',
    'Find annual reports, quarterly statements and material events by issuer or ticker.',
    'https://www.sec.gov/edgar/search/',
  ],
  [
    'Company filings',
    'India',
    'NSE corporate announcements',
    'Read exchange disclosures and announcements from listed Indian companies.',
    'https://www.nseindia.com/companies-listing/corporate-filings-announcements',
  ],
  [
    'Company filings',
    'India',
    'SEBI public issues',
    'Find draft and final offer documents for public issues, including red herring prospectuses.',
    'https://www.sebi.gov.in/filings/public-issues.html',
  ],
  [
    'Rates and credit',
    'United States',
    'New York Fed reference rates',
    'Check effective federal funds and secured overnight financing rates by date.',
    'https://www.newyorkfed.org/markets/reference-rates',
  ],
  [
    'Rates and credit',
    'United States',
    'U.S. Treasury yield curves',
    'Look up daily Treasury par yields by maturity.',
    'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',
  ],
  [
    'Rates and credit',
    'India',
    'Reserve Bank of India',
    'Find monetary policy decisions, banking publications and financial statistics.',
    'https://www.rbi.org.in/',
  ],
  [
    'Rates and credit',
    'Global',
    'Bank for International Settlements',
    'Explore policy rates, credit, exchange rates and global liquidity statistics.',
    'https://data.bis.org/',
  ],
  [
    'Economy',
    'Global',
    'World Bank Open Data',
    'Compare development indicators and read units, definitions and revision notes.',
    'https://data.worldbank.org/',
  ],
  [
    'Economy',
    'United States',
    'FRED',
    'Find the source, frequency and update history for economic time series.',
    'https://fred.stlouisfed.org/',
  ],
  [
    'Economy',
    'Euro area',
    'ECB Data Portal',
    'Research inflation, exchange rates, banking and monetary policy data.',
    'https://data.ecb.europa.eu/',
  ],
  [
    'Economy',
    'United States',
    'Bureau of Labor Statistics',
    'Follow inflation, employment and industry release calendars.',
    'https://www.bls.gov/schedule/',
  ],
  [
    'Energy and commodities',
    'United States',
    'U.S. Energy Information Administration',
    'Find energy inventories, production, prices and release schedules.',
    'https://www.eia.gov/',
  ],
  [
    'Energy and commodities',
    'Global',
    'World Bank Commodity Markets',
    'Download monthly commodity price data and read the Commodity Markets Outlook.',
    'https://www.worldbank.org/en/research/commodity-markets',
  ],
  [
    'Sectors and benchmarks',
    'United States',
    'Select Sector SPDR funds',
    'Inspect holdings, sector definitions and fund documents for U.S. equity sector ETFs.',
    'https://www.ssga.com/us/en/intermediary/capabilities/equities/sector-investing/select-sector-etfs',
  ],
  [
    'Sectors and benchmarks',
    'India',
    'Nifty sector indices',
    'Check index constituents, weights and sector index methodologies.',
    'https://www.niftyindices.com/indices/equity/sectoral-indices',
  ],
  [
    'Investor education',
    'United States',
    'Investor.gov',
    'Look up explanations of diversification, fees and investment products.',
    'https://www.investor.gov/',
  ],
  [
    'Investor education',
    'India',
    'SEBI Investor',
    'Read investor guidance and check registered market intermediaries.',
    'https://investor.sebi.gov.in/',
  ],
];
export function ResourceDesk() {
  const [region, setRegion] = useState(''),
    [group, setGroup] = useState(''),
    [query, setQuery] = useState('');
  const rows = resources.filter(
    (r) =>
      (!region || r[1] === region) &&
      (!group || r[0] === group) &&
      r
        .slice(0, 4)
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  return (
    <div className="f-stack">
      <section className="f-card">
        <div className="f-title-row">
          <h2>Source directory</h2>
          <small>{rows.length} resources</small>
        </div>
        <div className="f-inline f-desk-controls">
          <label>
            Search resources
            <input
              type="search"
              placeholder="Filings, yields, inflation…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Research area
            <select
              aria-label="Research area"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              <option value="">All topics</option>
              {Array.from(new Set(resources.map((r) => r[0]))).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Source region
            <select
              aria-label="Source region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              <option value="">All regions</option>
              {Array.from(new Set(resources.map((r) => r[1]))).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="f-resource-grid">
          {rows.map(([topic, place, name, detail, url]) => (
            <article key={url}>
              <small>
                {place} · {topic}
              </small>
              <h3>
                <Source href={url}>{name}</Source>
              </h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
        {!rows.length && (
          <p className="f-empty">No resources match this search.</p>
        )}
      </section>
      <section className="f-card f-methods">
        <h2 className="f-icon-title">
          <ShieldCheck size={22} />
          Data and verification
        </h2>
        <dl>
          <dt>Publisher verified</dt>
          <dd>
            A dated article appears in the publisher’s own feed and its link
            leads to that publisher’s publication site. Open the check to
            inspect both links.
          </dd>
          <dt>Record verified</dt>
          <dd>
            Qknows matched the issuer and document in SEC EDGAR, or matched an
            indicator, economy, year and value in the World Bank dataset. The
            mark identifies that specific record.
          </dd>
          <dt>Close cross-checked</dt>
          <dd>
            The latest available completed session in FRED matches the same
            index and date in Yahoo Finance to two decimals. The check sits
            beside that historical close. Intraday quotes carry their provider’s
            timestamp.
          </dd>
          <dt>Rate cross-checked</dt>
          <dd>
            The effective federal funds rate from the New York Fed matches the
            FRED redistribution for the same effective date.
          </dd>
          <dt>Reporting and forecasts</dt>
          <dd>
            News links credit the publisher. Forecast percentages reflect the
            named market and observation time. AI analysis and general reporting
            are displayed without verification marks.
          </dd>
          <dt>Returns and portfolios</dt>
          <dd>
            Sector tables compare closing price changes over matching dates.
            Dividends, fees and currency conversion are excluded. Portfolio
            weights are calculated separately within each listing currency.
          </dd>
        </dl>
      </section>
    </div>
  );
}
