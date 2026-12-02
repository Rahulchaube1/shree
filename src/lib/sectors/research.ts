import { address, doc, json, plain, record, result, rows } from './source';
import { crossrefList } from './source';
import type { Lookup } from './types';

const doiDate = (v: number[] | undefined) =>
  v?.map((n, i) => (i ? String(n).padStart(2, '0') : String(n))).join('-');
const first = (v: unknown) => (Array.isArray(v) ? v[0] : undefined);
async function pubMed(q: string) {
  const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const found = await json(
    address(base + 'esearch.fcgi', {
      db: 'pubmed',
      term: q,
      retmode: 'json',
      retmax: 14,
    }),
  );
  const ids = found.esearchresult?.idlist;
  if (!Array.isArray(ids)) throw Error('Missing publication index');
  if (!ids.length) return result([]);
  const data = await json(
    address(base + 'esummary.fcgi', {
      db: 'pubmed',
      id: ids.join(','),
      retmode: 'json',
    }),
  );
  if (!Array.isArray(data.result?.uids))
    throw Error('Missing publication records');
  return result(
    data.result.uids.flatMap((id: string) => {
      const p = data.result[id];
      if (!p?.title) return [];
      const authors = (p.authors || []).map((a: { name: string }) => a.name),
        doi = p.articleids?.find(
          (a: { idtype: string }) => a.idtype === 'doi',
        )?.value,
        journal = p.fulljournalname || p.source,
        date = p.pubdate;
      return [
        record(
          'PubMed · US National Library of Medicine',
          p.title,
          'https://pubmed.ncbi.nlm.nih.gov/' + id + '/',
          {
            Authors: authors.slice(0, 8).join(', '),
            Journal: journal,
            PMID: id,
            DOI: doi,
          },
          {
            date,
            dateLabel: 'Published',
            citation: doi
              ? {
                  doi,
                  authors: authors.slice(0, 100),
                  journal,
                  year: date?.match(/\d{4}/)?.[0],
                }
              : undefined,
          },
        ),
      ];
    }),
  );
}

async function europePMC(q: string) {
  const data = await json(
    address('https://www.ebi.ac.uk/europepmc/webservices/rest/search', {
      query: q,
      format: 'json',
      resultType: 'lite',
      pageSize: 14,
    }),
  );
  return result(
    rows(data.resultList.result).map((p) =>
      record(
        'Europe PMC',
        p.title,
        'https://europepmc.org/article/' +
          encodeURIComponent(p.source) +
          '/' +
          encodeURIComponent(p.id),
        {
          Authors: p.authorString,
          Journal: p.journalTitle || p.journalInfo?.journal?.title,
          Access: p.isOpenAccess === 'Y' ? 'Open access' : undefined,
          'Indexed citations': p.citedByCount,
          DOI: p.doi,
        },
        {
          description: p.abstractText,
          date: p.firstPublicationDate,
          dateLabel: 'Published',
          citation: p.doi
            ? {
                doi: p.doi,
                authors: p.authorString
                  ? String(p.authorString)
                      .replace(/\.$/, '')
                      .split(/,\s*/)
                      .slice(0, 100)
                  : (p.authorList?.author || [])
                      .map((a: { fullName: string }) => a.fullName)
                      .filter(Boolean)
                      .slice(0, 100),
                year: p.pubYear,
                journal: p.journalTitle || p.journalInfo?.journal?.title,
              }
            : undefined,
        },
      ),
    ),
  );
}
export const research: Record<string, Lookup> = {
  async conditions({ q }) {
    const xml = await doc(
      address('https://wsearch.nlm.nih.gov/ws/query', {
        db: 'healthTopics',
        term: q,
        retmax: 16,
      }),
      true,
    );
    return result(
      Array.from(xml.querySelectorAll('document')).map((d) => {
        const value = (key: string) =>
          d.querySelector('content[name="' + key + '"]')?.textContent || '';
        return record(
          'MedlinePlus',
          value('title'),
          d.getAttribute('url'),
          { Organisation: plain(value('organizationName')) },
          { description: value('FullSummary') },
        );
      }),
    );
  },
  async medicines({ q }) {
    const termEntered = q.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
    const synonyms: Record<string, string> = {
      paracetamol: 'acetaminophen',
      salbutamol: 'albuterol',
      adrenaline: 'epinephrine',
    };
    const term = synonyms[termEntered.toLowerCase()] || termEntered;
    if (!term) return result([]);
    const url = address('https://api.fda.gov/drug/label.json', {
      search:
        '(openfda.generic_name:"' +
        term +
        '" OR openfda.brand_name:"' +
        term +
        '")',
      limit: 14,
    });
    let data;
    try {
      data = await json(url);
    } catch (e) {
      if (String(e).includes('HTTP 404')) return result([]);
      throw e;
    }
    return result(
      rows(data.results).map((m) => {
        const f = m.openfda || {},
          d = m.effective_time || '';
        return record(
          'US FDA · DailyMed',
          first(f.brand_name) || first(f.generic_name),
          'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=' +
            encodeURIComponent(m.set_id),
          {
            'Generic name': first(f.generic_name),
            Manufacturer: first(f.manufacturer_name),
            Route: f.route?.join(', '),
            'Dosage form': f.dosage_form?.join(', '),
          },
          {
            description: first(m.purpose) || first(m.indications_and_usage),
            date: d.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'),
            dateLabel: 'Label effective',
          },
        );
      }),
      term !== termEntered
        ? 'US labels use the name ' + term + ' for this search.'
        : undefined,
    );
  },
  async trials({ q, status }) {
    const data = await json(
      address('https://clinicaltrials.gov/api/v2/studies', {
        'query.term': q,
        'filter.overallStatus': status === 'all' ? undefined : status,
        pageSize: 16,
      }),
    );
    return result(
      rows(data.studies).map(({ protocolSection: p }) => {
        const id = p.identificationModule,
          st = p.statusModule;
        return record(
          'ClinicalTrials.gov',
          id.briefTitle,
          'https://clinicaltrials.gov/study/' + id.nctId,
          {
            Identifier: id.nctId,
            Recruitment: st.overallStatus?.replaceAll('_', ' '),
            Sponsor: p.sponsorCollaboratorsModule?.leadSponsor?.name,
            Study: p.designModule?.studyType,
            Phase: p.designModule?.phases?.join(', '),
            Countries: [
              ...new Set(
                (p.contactsLocationsModule?.locations || []).map(
                  (l: { country: string }) => l.country,
                ),
              ),
            ]
              .slice(0, 8)
              .join(', '),
          },
          {
            description: p.descriptionModule?.briefSummary,
            date: st.lastUpdatePostDateStruct?.date,
            dateLabel: 'Registry updated',
          },
        );
      }),
    );
  },
  async papers({ q, sort }) {
    const data = await crossrefList(
      address('https://api.crossref.org/works', {
        mailto: 'support@everestqai.com',
        query: q,
        rows: 16,
        sort:
          sort === 'cited'
            ? 'is-referenced-by-count'
            : sort === 'published'
              ? 'published'
              : undefined,
      }),
    );
    return result(
      rows(data.message.items).map((p) => {
        const authors = (p.author || [])
          .map(
            (a: { given?: string; family?: string; name?: string }) =>
              a.name || [a.given, a.family].filter(Boolean).join(' '),
          )
          .filter(Boolean);
        const date = doiDate(p.published?.['date-parts']?.[0]),
          journal = first(p['container-title']);
        return record(
          'Crossref',
          first(p.title),
          'https://doi.org/' + p.DOI,
          {
            Authors: authors.slice(0, 6).join(', '),
            Publication: journal,
            'Indexed citations': p['is-referenced-by-count'],
            Publisher: p.publisher,
            DOI: p.DOI,
          },
          {
            date,
            dateLabel: 'Published',
            description: p.abstract,
            citation: {
              doi: p.DOI,
              authors: authors.slice(0, 100),
              year: date?.slice(0, 4),
              journal,
            },
          },
        );
      }),
    );
  },
  async journals({ q }) {
    const data = await crossrefList(
      address('https://api.crossref.org/journals', {
        query: q,
        rows: 16,
        mailto: 'support@everestqai.com',
      }),
    );
    return result(
      rows(data.message.items).map((p) =>
        record(
          'Crossref',
          p.title,
          'https://portal.issn.org/resource/ISSN/' + first(p.ISSN),
          {
            ISSN: p.ISSN?.join(', '),
            Publisher: p.publisher,
            'Indexed works': p.counts?.['total-dois'],
          },
        ),
      ),
    );
  },
  async biomed({ q }) {
    const sources = [pubMed(q), europePMC(q)];
    try {
      return await Promise.any(
        sources.map(async (source) => {
          const data = await source;
          if (!data.items.length) throw Error('No matches');
          return data;
        }),
      );
    } catch {
      const checked = await Promise.allSettled(sources);
      if (checked.every((r) => r.status === 'rejected'))
        throw Error('Biomedical indexes unavailable');
      return result(
        [],
        checked.some((r) => r.status === 'rejected')
          ? 'One index could not be checked. The available index returned no matches.'
          : undefined,
      );
    }
  },
  async universities({ q }) {
    const data = await json(
      address('https://api.ror.org/v2/organizations', {
        query: q,
        filter: 'types:education',
      }),
    );
    return result(
      rows(data.items)
        .slice(0, 20)
        .map((p) => {
          const l = p.locations?.[0]?.geonames_details;
          return record(
            'Research Organization Registry',
            p.names?.find((n: { types: string[] }) =>
              n.types.includes('ror_display'),
            )?.value || p.names?.[0]?.value,
            p.id,
            {
              City: l?.name,
              Country: l?.country_name,
              Established: p.established,
              Status: p.status,
              ROR: p.id,
            },
            {
              links: (p.links || [])
                .filter((x: { type: string }) => x.type === 'website')
                .map((x: { value: string }) => ({
                  name: 'University website',
                  url: x.value,
                })),
            },
          );
        }),
    );
  },
  async courses({ q }) {
    const data = await json(
      address('https://api.learn.mit.edu/api/v1/learning_resources_search/', {
        q,
        resource_type: 'course',
        limit: 16,
      }),
    );
    return result(
      rows(data.results).map((row) => {
        const p = row._source || row;
        return record(
          'MIT Learn',
          p.title,
          p.url ||
            p.runs?.[0]?.url ||
            'https://learn.mit.edu/search?q=' + encodeURIComponent(p.title),
          {
            Provider: p.offered_by?.name || p.platform?.name,
            Cost:
              p.free === true ? 'Free' : p.free === false ? 'Paid' : undefined,
            Topics: p.topics
              ?.slice(0, 4)
              .map((t: { name: string }) => t.name)
              .join(', '),
            Level: p.runs?.[0]?.level?.join?.(', '),
          },
          { description: p.description, image: p.image?.url },
        );
      }),
    );
  },
};
