import {
  address,
  doc,
  json,
  longCache,
  record,
  result,
  rows,
  words,
} from './source';
import type { Lookup } from './types';

function government(mode: string): Lookup {
  return async ({ q }) => {
    const term =
      mode === 'scholarships' && !/scholarship/i.test(q)
        ? 'scholarship ' + q
        : q;
    const data = await json(
      address('https://www.gov.uk/api/search.json', {
        q: term,
        count: 18,
        fields: 'title,description,link,public_timestamp,organisations,format',
        filter_format:
          mode === 'publicrecords'
            ? 'foi_release'
            : mode === 'services'
              ? 'guide'
              : undefined,
        order: !term ? '-public_timestamp' : undefined,
      }),
    );
    return result(
      rows(data.results).map((x) =>
        record(
          'GOV.UK',
          x.title,
          new URL(x.link, 'https://www.gov.uk').href,
          {
            Type: x.format?.replaceAll('_', ' '),
            Organisation: x.organisations
              ?.map((a: { title: string }) => a.title)
              .join(', '),
          },
          {
            date: x.public_timestamp,
            dateLabel: 'Published or updated',
            description: x.description,
          },
        ),
      ),
    );
  };
}
const jurisdiction = {
  uk: [
    'The National Archives',
    'https://caselaw.nationalarchives.gov.uk/atom.xml',
  ],
  us: ['CourtListener', 'https://www.courtlistener.com/feed/search/'],
  in: [
    'Indian Kanoon · Supreme Court of India',
    'https://indiankanoon.org/feeds/latest/supremecourt/',
  ],
};
export const civic: Record<string, Lookup> = {
  scholarships: government('scholarships'),
  services: government('services'),
  publicrecords: government('publicrecords'),
  async rules({ q }) {
    const data = await json(
      address('https://www.federalregister.gov/api/v1/documents.json', {
        'conditions[term]': q,
        per_page: 18,
        order: 'newest',
      }),
    );
    return result(
      rows(data.results).map((p) =>
        record(
          'US Federal Register',
          p.title,
          p.html_url,
          {
            Type: p.type,
            Agencies: p.agencies
              ?.map((a: { name: string }) => a.name)
              .join(', '),
            Document: p.document_number,
          },
          {
            date: p.publication_date,
            dateLabel: 'Published',
            description: p.abstract,
            links: [{ name: 'Original PDF', url: p.pdf_url }],
          },
        ),
      ),
    );
  },
  async regulations({ q }) {
    const data = await json(
      address('https://www.ecfr.gov/api/search/v1/results', {
        query: q || 'law',
        per_page: 16,
      }),
    );
    return result(
      rows(data.results).map((p) => {
        const h = p.hierarchy,
          t = p.headings || {},
          url =
            'https://www.ecfr.gov/current/title-' +
            h.title +
            (h.section
              ? '/section-' + encodeURIComponent(h.section)
              : h.part
                ? '/part-' + encodeURIComponent(h.part)
                : '');
        return record(
          'US eCFR',
          t.section || t.part || t.chapter || t.title,
          url,
          {
            Title: h.title,
            Part: h.part,
            Section: h.section,
            Agency: t.chapter,
          },
          {
            description: p.full_text_excerpt,
            date: p.starts_on,
            dateLabel: 'Effective from',
          },
        );
      }),
    );
  },
  async statutes({ letter, q }) {
    const base = 'https://laws-lois.justice.gc.ca/eng/acts/',
      d = await doc(base + letter + '.html');
    const acts = Array.from(
      d.querySelectorAll('main a[href$="/index.html"]'),
    ).filter((a) =>
      /^[A-Z0-9][A-Z0-9.\-]*\/index\.html$/i.test(a.getAttribute('href') || ''),
    );
    if (!acts.length && d.querySelector('h1')?.textContent?.includes('404'))
      throw Error('Collection unavailable');
    return result(
      acts
        .filter((a) => words(q, a.textContent))
        .map((a) => {
          const path = a.getAttribute('href')!,
            id = path.split('/')[0];
          return record(
            'Justice Laws Canada',
            a.textContent,
            base + path,
            { Jurisdiction: 'Canada · federal', Identifier: id },
            {
              links: [
                {
                  name: 'Official PDF',
                  url: 'https://laws-lois.justice.gc.ca/PDF/' + id + '.pdf',
                },
              ],
            },
          );
        }),
    );
  },
  async judgments({ jurisdiction: key, q }) {
    const [source, base] = jurisdiction[key as keyof typeof jurisdiction];
    const xml = await doc(
      address(
        base,
        key === 'uk' ? { query: q } : key === 'us' ? { q, type: 'o' } : {},
      ),
      true,
    );
    return result(
      Array.from(xml.querySelectorAll('entry, item'))
        .filter((el) => key !== 'in' || words(q, el.textContent))
        .map((el) => {
          const t = (sel: string) => el.querySelector(sel)?.textContent || '';
          const link =
            el.querySelector('link[rel="alternate"]')?.getAttribute('href') ||
            el.querySelector('link')?.getAttribute('href') ||
            t('link');
          return record(
            source,
            t('title'),
            link,
            { Archive: source },
            {
              description: t('summary') || t('description'),
              date: t('published') || t('updated') || t('pubDate'),
              dateLabel: 'Archive date',
            },
          );
        }),
      key === 'in'
        ? 'Search covers the latest decisions in the Supreme Court feed.'
        : undefined,
    );
  },
  async entities({ q }) {
    const data = await json(
      address('https://api.gleif.org/api/v1/lei-records', {
        'filter[entity.legalName]': q,
        'page[size]': 16,
      }),
    );
    return result(
      rows(data.data).map((p) => {
        const e = p.attributes.entity,
          r = p.attributes.registration,
          a = e.legalAddress;
        return record(
          'GLEIF',
          e.legalName?.name,
          'https://api.gleif.org/api/v1/lei-records/' + p.id,
          {
            LEI: p.id,
            'Entity status': e.status,
            Registration: r.status,
            Country: a?.country,
            Address: [...(a?.addressLines || []), a?.city, a?.postalCode]
              .filter(Boolean)
              .join(', '),
          },
          {
            date: r.lastUpdateDate,
            dateLabel: 'Registry updated',
            links: [
              {
                name: 'Company profile',
                url: 'https://lei.bloomberg.com/leis/view/' + p.id,
              },
            ],
          },
        );
      }),
    );
  },
  async startups({ q, batch }) {
    const data = await longCache('yc:' + batch, () =>
      json('https://yc-oss.github.io/api/batches/' + batch + '.json'),
    );
    const records = result(
      rows(data.value)
        .filter((p) => words(q, p.name, p.one_liner, p.all_locations, p.tags))
        .map((p) =>
          record(
            'Y Combinator · YC OSS',
            p.name,
            'https://www.ycombinator.com/companies/' + p.slug,
            {
              Cohort: p.batch,
              Industry: p.industry,
              Location: p.all_locations,
              Status: p.status,
            },
            {
              description: p.one_liner || p.long_description,
              image: p.small_logo_thumb_url,
              links: [{ name: 'Company website', url: p.website }],
            },
          ),
        ),
    );
    return {
      ...records,
      checkedAt: new Date(data.time).toISOString(),
      stale: data.stale,
    };
  },
  async funding({ q }) {
    const data = await json('https://api.grants.gov/v1/api/search2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keyword: q, oppStatuses: 'posted', rows: 18 }),
    });
    return result(
      rows(data.data.oppHits).map((p) =>
        record(
          'Grants.gov',
          p.title,
          'https://www.grants.gov/search-results-detail/' + p.id,
          {
            Agency: p.agencyName,
            Number: p.number,
            Status: p.oppStatus,
            Deadline: p.closeDate,
          },
          { date: p.openDate, dateLabel: 'Opened' },
        ),
      ),
    );
  },
};
