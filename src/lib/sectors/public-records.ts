import {
  address,
  doc,
  json,
  plain,
  record,
  result,
  rows,
  words,
} from './source';
import type { Lookup } from './types';

const fdaDate = (s: string) =>
  s?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
function recalls(product: 'drug' | 'food'): Lookup {
  return async ({ risk, q }) => {
    const api = 'https://api.fda.gov/' + product + '/enforcement.json';
    const phrase = q.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
    const search = [
      risk !== 'all' && 'classification:"' + risk + '"',
      phrase &&
        '(product_description:"' +
          phrase +
          '" OR recalling_firm:"' +
          phrase +
          '")',
    ]
      .filter(Boolean)
      .join(' AND ');
    let data;
    try {
      data = await json(
        address(api, {
          search,
          sort: 'report_date:desc',
          limit: 24,
        }),
      );
    } catch (e) {
      if (e instanceof Error && e.message === 'Source HTTP 404' && search)
        return result([]);
      throw e;
    }
    return result(
      rows(data.results).map((p) =>
        record(
          'US FDA',
          p.product_description,
          address(api, { search: 'recall_number:"' + p.recall_number + '"' }),
          {
            'Recall number': p.recall_number,
            Classification: p.classification,
            Status: p.status,
            'Reporting firm': p.recalling_firm,
            'Recall initiated': fdaDate(p.recall_initiation_date),
            'Affected lot codes': p.code_info,
            Distribution: p.distribution_pattern,
            Quantity: p.product_quantity,
          },
          {
            id: p.recall_number,
            date: fdaDate(p.report_date),
            dateLabel: 'Report date',
            description: p.reason_for_recall,
          },
        ),
      ),
    );
  };
}
const names = (a: unknown, key = 'Name') =>
  Array.isArray(a)
    ? a
        .map((v) => plain(v[key]))
        .filter(Boolean)
        .join(' · ')
    : '';
const yesNo = (v: unknown) =>
  typeof v === 'boolean' ? (v ? 'Yes' : 'No') : undefined;
const isoDay = (s: string) => s?.split('T')[0];

export const publicRecords: Record<string, Lookup> = {
  'drug-recalls': recalls('drug'),
  'food-recalls': recalls('food'),
  async 'product-recalls'({ q, window }) {
    const start = new Date(Date.now() - Number(window) * 86400000)
      .toISOString()
      .slice(0, 10);
    const data = await json(
      address('https://www.saferproducts.gov/RestWebServices/Recall', {
        format: 'json',
        RecallDateStart: start,
        RecallDateEnd: new Date().toISOString().slice(0, 10),
      }),
    );
    const notices = rows(data);
    if (
      notices.some(
        (p) => Number(p.RecallID) === 0 && /^error/i.test(p.Title || ''),
      )
    )
      throw Error('CPSC reported a catalogue error.');
    return result(
      notices
        .filter((p) =>
          words(
            q,
            p.Title,
            p.Description,
            names(p.Products),
            names(p.Manufacturers),
          ),
        )
        .sort(
          (a, b) =>
            String(b.RecallDate).localeCompare(String(a.RecallDate)) ||
            Number(b.RecallID) - Number(a.RecallID),
        )
        .slice(0, 30)
        .map((p) =>
          record(
            'US CPSC',
            p.Title,
            p.URL,
            {
              Product: names(p.Products),
              'Recall number': p.RecallNumber,
              Hazard: names(p.Hazards),
              'Remedy type': names(p.RemedyOptions, 'Option'),
              Remedy: names(p.Remedies),
              Units: names(p.Products, 'NumberOfUnits'),
              Injuries: names(p.Injuries),
            },
            {
              date: isoDay(p.RecallDate),
              dateLabel: 'Recalled',
              description: p.Description,
              image: p.Images?.[0]?.URL,
            },
          ),
        ),
    );
  },
  async bills({ q }) {
    const d = await json(
      address('https://bills-api.parliament.uk/api/v1/Bills', {
        SearchTerm: q,
        Take: 24,
        SortOrder: 'DateUpdatedDescending',
      }),
    );
    return result(
      rows(d.items).map((b) =>
        record(
          'UK Parliament',
          b.shortTitle,
          'https://bills.parliament.uk/bills/' + b.billId,
          {
            Stage: b.currentStage?.description,
            'Current House': b.currentHouse,
            'Originating House': b.originatingHouse,
            Status: b.isAct
              ? 'Royal assent'
              : b.billWithdrawn
                ? 'Withdrawn'
                : b.isDefeated
                  ? 'Defeated'
                  : 'Bill',
            'Bill ID': b.billId,
          },
          { date: b.lastUpdate, dateLabel: 'Last parliamentary update' },
        ),
      ),
    );
  },
  async filings({ issuer, form }) {
    const d = await json(
      'https://data.sec.gov/submissions/CIK' + issuer + '.json',
      { headers: { 'User-Agent': 'EverestQ Qknows support@everestqai.com' } },
    );
    const files = d.filings?.recent;
    if (!Array.isArray(files?.accessionNumber))
      throw Error('Missing filing index');
    return result(
      (files.accessionNumber as string[])
        .flatMap((acc, i) => {
          const type = String(files.form[i]),
            primary = files.primaryDocument[i];
          if (!primary || !/^[\w.\-/]+$/.test(primary)) return [];
          if (form === 'reports' && !/^(10-[KQ]|20-F|40-F)(\/A)?$/.test(type))
            return [];
          if (form === 'current' && !/^(8-K|6-K)(\/A)?$/.test(type)) return [];
          return [
            record(
              'US SEC EDGAR',
              d.name +
                ' · ' +
                type +
                ' · ' +
                (files.reportDate[i] || files.filingDate[i]),
              'https://www.sec.gov/Archives/edgar/data/' +
                Number(issuer) +
                '/' +
                acc.replaceAll('-', '') +
                '/' +
                primary,
              {
                Form: type,
                'Reporting period': files.reportDate[i],
                'Accession number': acc,
                'Primary document': primary,
                Industry: d.sicDescription,
                Ticker: d.tickers?.join(' · '),
              },
              {
                date: files.filingDate[i],
                dateLabel: 'Filed',
                description: files.primaryDocDescription[i],
              },
            ),
          ];
        })
        .slice(0, 30),
    );
  },
  async 'travel-advice'({ destination, q }) {
    const base = 'https://www.gov.uk/foreign-travel-advice/' + destination,
      d = await json(
        'https://www.gov.uk/api/content/foreign-travel-advice/' + destination,
      );
    return result(
      rows(d.details?.parts)
        .filter((p) => words(q, p.title, plain(p.body, 10000)))
        .map((p) =>
          record(
            'UK FCDO',
            p.title,
            base + '/' + p.slug,
            {
              Destination: d.title,
              Section: p.title,
              'Latest advisory change': d.details.change_description,
              'Page reviewed': d.details.reviewed_at?.slice(0, 10),
            },
            {
              date: d.public_updated_at,
              dateLabel: 'Advisory updated',
              description: plain(p.body, 730),
            },
          ),
        ),
    );
  },
  async 'owner-reports'({ make, model, year }) {
    const base = 'https://api.nhtsa.gov/complaints/complaintsByVehicle';
    const getModel = async (name: string) =>
      rows(
        (await json(address(base, { make, model: name, modelYear: year })))
          .results,
      );
    let complaints;
    let notice: string | undefined;
    try {
      complaints = await getModel(model);
    } catch (e) {
      if (!(e instanceof Error) || e.message !== 'Source HTTP 400') throw e;
      const menu = await json(
        address('https://api.nhtsa.gov/products/vehicle/models', {
          make,
          modelYear: year,
          issueType: 'c',
        }),
      ).catch((err) => {
        if (err instanceof Error && err.message === 'Source HTTP 400')
          return { results: [] };
        throw err;
      });
      const matches = rows(menu.results)
        .map((p) => String(p.model))
        .filter((name) => words(model, name));
      if (!matches.length)
        return result(
          [],
          'No model matched the NHTSA complaint catalogue for this make and year.',
        );
      const chosen = matches.slice(0, 4);
      const groups = await Promise.all(
        chosen.map(async (name) => {
          try {
            return await getModel(name);
          } catch (err) {
            if (err instanceof Error && err.message === 'Source HTTP 400')
              return [];
            throw err;
          }
        }),
      );
      complaints = groups.flat();
      notice =
        'NHTSA reports variants separately. Showing ' +
        chosen.join(', ') +
        (matches.length > chosen.length
          ? '. Enter a more specific model to see other variants.'
          : '.');
    }

    return result(
      complaints
        .sort(
          (a, b) =>
            Date.parse(b.dateComplaintFiled) -
              Date.parse(a.dateComplaintFiled) || b.odiNumber - a.odiNumber,
        )
        .slice(0, 28)
        .map((p) =>
          record(
            'US NHTSA',
            (p.products?.[0]?.productModel || model) + ' · ' + p.components,
            address('https://api.nhtsa.gov/complaints/odinumber', {
              odinumber: p.odiNumber,
            }),
            {
              'Complaint ID': p.odiNumber,
              Vehicle: [
                year,
                make,
                p.products?.[0]?.productModel || model,
              ].join(' '),
              'Reported incident': p.dateOfIncident,
              Crash: yesNo(p.crash),
              Fire: yesNo(p.fire),
              'Reported injuries': p.numberOfInjuries,
              'Reported deaths': p.numberOfDeaths,
            },
            {
              id: String(p.odiNumber),
              date: p.dateComplaintFiled,
              dateLabel: 'Complaint filed',
            },
          ),
        ),
      notice,
    );
  },
  async 'written-answers'({ q }) {
    const d = await json(
      address(
        'https://questions-statements-api.parliament.uk/api/writtenquestions/questions',
        { answered: 'Answered', take: 24, searchTerm: q },
      ),
    );
    return result(
      rows(d.results)
        .map((x) => x.value)
        .filter((p) => p.dateAnswered && p.answerText)
        .map((p) =>
          record(
            'UK Parliament',
            p.heading || plain(p.questionText, 130),
            'https://questions-statements.parliament.uk/written-questions/detail/' +
              isoDay(p.dateTabled) +
              '/' +
              p.uin,
            {
              Department: p.answeringBodyName,
              House: p.house,
              'Question number': p.uin,
              'Tabled on': isoDay(p.dateTabled),
              Question: p.questionText,
              'Holding reply': yesNo(p.answerIsHolding),
              Correction: yesNo(p.answerIsCorrection),
            },
            {
              date: isoDay(p.dateAnswered),
              dateLabel: 'Answered',
              description: p.answerText,
            },
          ),
        ),
    );
  },
  async 'role-skills'({ profile }) {
    const url =
        'https://nationalcareers.service.gov.uk/job-profiles/' + profile,
      d = await doc(url);
    const profession = plain(d.querySelector('h1')?.textContent),
      sections = Array.from(
        d.querySelectorAll('section.job-profile-subsection'),
      );
    if (!profession || !sections.length)
      throw Error('Unrecognised occupation profile');
    return result(
      sections
        .flatMap((s) => {
          const name = plain(s.querySelector('h3')?.textContent);
          if (
            !/skills and knowledge|day-to-day tasks|working environment|university|college|apprenticeship|direct application|other routes/i.test(
              name,
            )
          )
            return [];
          const contents =
              s.querySelector('.job-profile-subsection-content') || s,
            lis = Array.from(contents.querySelectorAll('li')).map((li) =>
              plain(li.textContent, 230),
            );
          const anchor =
            s.id ||
            s.closest('.govuk-accordion__section')?.querySelector('h2[id]')
              ?.id ||
            '';
          return [
            record(
              'National Careers Service',
              name + ' · ' + profession,
              url + (anchor ? '#' + anchor : ''),
              {
                Occupation: profession,
                Section: name,
                ...Object.fromEntries(
                  lis.slice(0, 9).map((v, i) => ['Item ' + (i + 1), v]),
                ),
              },
              { description: plain(contents.textContent, 745) },
            ),
          ];
        })
        .sort(
          (a, b) =>
            Number(b.title.startsWith('Skills and')) -
            Number(a.title.startsWith('Skills and')),
        ),
    );
  },
};
