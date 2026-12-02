import {
  address,
  doc,
  json,
  longCache,
  num,
  number,
  record,
  result,
  rows,
  words,
} from './source';
import type { Lookup } from './types';
const shops: Record<string, [string, string, string]> = {
  arduino: ['Arduino Store', 'https://store-usa.arduino.cc', 'USD'],
  pimoroni: ['Pimoroni', 'https://shop.pimoroni.com', 'GBP'],
  allbirds: ['Allbirds', 'https://www.allbirds.com', 'USD'],
};
const products: Lookup = async ({ shop, q }) => {
  const [source, host, currency] = shops[shop];
  let list;
  if (q) {
    const p = await json(
      address(host + '/search/suggest.json', {
        q,
        'resources[type]': 'product',
        'resources[limit]': 10,
      }),
    );
    list = rows(p.resources.results.products);
  } else {
    list = rows((await json(host + '/products.json?limit=36')).products);
  }
  return result(
    list.map((p) => {
      const vs = p.variants || [],
        prices = vs
          .map((v: { price: string }) => num(v.price))
          .filter((v: unknown): v is number => typeof v === 'number'),
        lo = num(p.price_min) ?? (prices.length ? Math.min(...prices) : null),
        hi = num(p.price_max) ?? (prices.length ? Math.max(...prices) : null),
        flags = vs
          .map((v: { available?: boolean }) => v.available)
          .filter((v: unknown) => typeof v === 'boolean');
      const available =
        typeof p.available === 'boolean'
          ? p.available
          : flags.length
            ? flags.includes(true)
            : undefined;
      return record(
        source,
        p.title,
        host + '/products/' + p.handle,
        {
          Retailer: source,
          Brand: p.vendor,
          'Published price':
            lo === null
              ? undefined
              : currency +
                ' ' +
                lo.toFixed(2) +
                (hi !== null && hi > lo ? ' – ' + hi.toFixed(2) : ''),
          Availability:
            available === undefined
              ? undefined
              : available
                ? 'Available'
                : 'Sold out',
          'Listed variants': vs.length || undefined,
          Category: p.product_type || p.type,
        },
        {
          image: p.images?.[0]?.src || p.featured_image?.url || p.image,
          description: p.body_html || p.body,
          date: p.updated_at,
          dateLabel: 'Catalogue updated',
        },
      );
    }),
  );
};
function employment(intern: boolean): Lookup {
  return async ({ board, q }) => {
    const data = await longCache('lever:' + board, () =>
      json('https://api.lever.co/v0/postings/' + board + '?mode=json'),
    );
    const records = result(
      rows(data.value)
        .filter(
          (p) =>
            !intern ||
            /\bintern(?:s|ship)?\b|placement|co-op/i.test(
              p.text + ' ' + p.categories?.commitment,
            ),
        )
        .filter((p) =>
          words(
            q,
            p.text,
            Object.values(p.categories || {}).join(' '),
            p.workplaceType,
          ),
        )
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((p) => {
          const c = p.categories || {},
            s = p.salaryRange;
          return record(
            'Employer · Lever',
            p.text,
            p.hostedUrl,
            {
              Employer: board,
              Location: c.location,
              Team: c.team,
              Commitment: c.commitment,
              Workplace: p.workplaceType,
              'Advertised pay': s
                ? [s.currency, s.min, '–', s.max, s.interval].join(' ')
                : undefined,
            },
            {
              description: p.descriptionBodyPlain || p.descriptionPlain,
              date: p.createdAt
                ? new Date(p.createdAt).toISOString()
                : undefined,
              dateLabel: 'Posted',
              links: [{ name: 'Apply with employer', url: p.applyUrl }],
            },
          );
        }),
    );
    return {
      ...records,
      checkedAt: new Date(data.time).toISOString(),
      stale: data.stale,
    };
  };
}
export const catalogues: Record<string, Lookup> = {
  offers: products,
  hardware: products,
  jobs: employment(false),
  internships: employment(true),
  async salary({ profile }) {
    const url =
        'https://nationalcareers.service.gov.uk/job-profiles/' + profile,
      d = await doc(url),
      pay = d.querySelector('.job-profile-salary')?.textContent;
    if (!pay) throw Error('Salary profile unavailable');
    return result([
      record(
        'UK National Careers Service',
        d.querySelector('h1')?.textContent,
        url,
        {
          'Typical yearly salary': pay,
          'Typical hours': d.querySelector('.job-profile-hours')?.textContent,
          Location: 'United Kingdom',
        },
        {
          description:
            d.querySelector('.job-profile-overview p')?.textContent ||
            d
              .querySelector('meta[name="description"]')
              ?.getAttribute('content') ||
            '',
        },
      ),
    ]);
  },
  async models({ q }) {
    const d = await json(
      address('https://huggingface.co/api/models', {
        search: q,
        limit: 20,
        sort: 'downloads',
      }),
    );
    return result(
      rows(d).map((p) =>
        record(
          'Hugging Face',
          p.id,
          'https://huggingface.co/' + p.id,
          {
            'Downloads (30 days)': p.downloads,
            Likes: p.likes,
            Task: p.pipeline_tag,
            Library: p.library_name,
            Licence: p.tags
              ?.find((t: string) => t.startsWith('license:'))
              ?.slice(8),
          },
          { date: p.createdAt, dateLabel: 'Created' },
        ),
      ),
    );
  },
  async software({ q }) {
    const d = await json(
      address('https://registry.npmjs.org/-/v1/search', {
        text: q || 'software',
        size: 18,
      }),
    );
    return result(
      rows(d.objects).map((item) => {
        const p = item.package;
        return record(
          'npm',
          p.name,
          p.links.npm,
          {
            Version: p.version,
            Publisher: p.publisher?.username,
            Licence: p.license,
            'Monthly downloads': item.downloads?.monthly,
          },
          {
            description: p.description,
            date: p.date,
            dateLabel: 'Version published',
            links: [
              { name: 'Repository', url: p.links.repository },
              { name: 'Documentation', url: p.links.homepage },
            ],
          },
        );
      }),
    );
  },
  async repos({ q, order }) {
    const token = process.env.QKNOWS_GITHUB_TOKEN,
      d = await json(
        address('https://api.github.com/search/repositories', {
          q: q || 'stars:>100',
          sort: order,
          per_page: 16,
        }),
        token ? { headers: { Authorization: 'Bearer ' + token } } : undefined,
      );
    return result(
      rows(d.items).map((p) =>
        record(
          'GitHub',
          p.full_name,
          p.html_url,
          {
            Language: p.language,
            Stars: p.stargazers_count,
            Forks: p.forks_count,
            Licence: p.license?.spdx_id,
            'Open issues': p.open_issues_count,
          },
          {
            date: p.pushed_at,
            dateLabel: 'Last push',
            description: p.description,
            links: [{ name: 'Project site', url: p.homepage }],
          },
        ),
      ),
    );
  },
  async docs({ q }) {
    const d = await json(
      address('https://developer.mozilla.org/api/v1/search', {
        q: q || 'web',
        locale: 'en-US',
      }),
    );
    return result(
      rows(d.documents).map((p) =>
        record(
          'MDN Web Docs',
          p.title,
          new URL(p.mdn_url, 'https://developer.mozilla.org').href,
          {
            Locale: p.locale,
            Section: p.slug?.split('/').slice(0, -1).join(' / '),
          },
          { description: p.summary },
        ),
      ),
    );
  },
  async books({ q }) {
    const d = await json(
      address('https://openlibrary.org/search.json', {
        q: q || 'books',
        page: 1,
        limit: 16,
        fields:
          'key,title,author_name,first_publish_year,edition_count,cover_i,isbn',
      }),
    );
    return result(
      rows(d.docs).map((p) =>
        record(
          'Open Library',
          p.title,
          'https://openlibrary.org' + p.key,
          {
            Authors: p.author_name?.join(', '),
            Editions: p.edition_count,
            ISBN: p.isbn?.[0],
          },
          {
            date: String(p.first_publish_year || ''),
            dateLabel: 'First published',
            image: p.cover_i
              ? 'https://covers.openlibrary.org/b/id/' + p.cover_i + '-M.jpg'
              : undefined,
          },
        ),
      ),
    );
  },
  async movies({ q }) {
    const d = await json(
      address('https://www.wikidata.org/w/api.php', {
        action: 'wbsearchentities',
        search: q || 'film',
        language: 'en',
        limit: 48,
        format: 'json',
      }),
    );
    return result(
      rows(d.search)
        .filter(
          (p) =>
            /\b(film|movie|documentary)\b/i.test(p.description || '') &&
            !/\b(filmmaker|director|actress|actor|disambiguation|series of films|soundtrack|score for|film studio)\b/i.test(
              p.description || '',
            ),
        )
        .map((p) =>
          record(
            'Wikidata',
            p.label,
            'https://www.wikidata.org/wiki/' + p.id,
            { Identifier: p.id, Description: p.description },
            {
              links: [
                {
                  name: 'Search Wikipedia for this film',
                  url: address('https://en.wikipedia.org/w/index.php', {
                    search: p.label + ' ' + p.description,
                  }),
                },
              ],
            },
          ),
        ),
    );
  },
  async music({ q }) {
    let appleResponded = false;
    try {
      const catalogue = await json(
        address('https://itunes.apple.com/search', {
          term: q || 'music',
          media: 'music',
          entity: 'song',
          country: 'US',
          limit: 16,
        }),
      );
      const published = rows(catalogue.results);
      appleResponded = true;
      if (published.length)
        return result(
          published.map((p) =>
            record(
              'Apple Music',
              p.trackName,
              p.trackViewUrl,
              {
                Artist: p.artistName,
                Release: p.collectionName,
                Genre: p.primaryGenreName,
                'Length (minutes)': p.trackTimeMillis
                  ? number(p.trackTimeMillis / 60000)
                  : undefined,
                Storefront: p.country,
              },
              {
                date: p.releaseDate,
                dateLabel: 'Released',
                image: p.artworkUrl100,
              },
            ),
          ),
        );
    } catch {
      /* MusicBrainz supplies an independent recording catalogue. */
    }

    let d;
    try {
      d = await json(
        address('https://musicbrainz.org/ws/2/recording/', {
          query: q || 'music',
          fmt: 'json',
          limit: 16,
        }),
      );
    } catch (error) {
      if (appleResponded)
        return result(
          [],
          'Apple Music returned no matches. MusicBrainz could not be checked.',
        );
      throw error;
    }
    return result(
      rows(d.recordings).map((p) =>
        record(
          'MusicBrainz',
          p.title,
          'https://musicbrainz.org/recording/' + p.id,
          {
            Artist: p['artist-credit']
              ?.map(
                (a: {
                  name?: string;
                  artist?: { name: string };
                  joinphrase?: string;
                }) => (a.name || a.artist?.name || '') + (a.joinphrase || ''),
              )
              .join(''),
            Release: p.releases?.[0]?.title,
            'Length (minutes)': p.length ? number(p.length / 60000) : undefined,
          },
          { date: p['first-release-date'], dateLabel: 'First release' },
        ),
      ),
    );
  },
  async people({ q }) {
    const d = await json(
      address('https://api.tvmaze.com/search/people', { q: q || 'Taylor' }),
    );
    return result(
      rows(d).map(({ person: p }) =>
        record(
          'TVmaze',
          p.name,
          p.url,
          { Country: p.country?.name, Born: p.birthday },
          { image: p.image?.medium },
        ),
      ),
    );
  },
  async shows({ q }) {
    const d = await json(
      address('https://api.tvmaze.com/search/shows', { q: q || 'show' }),
    );
    return result(
      rows(d).map(({ show: p }) =>
        record(
          'TVmaze',
          p.name,
          p.url,
          {
            Genres: p.genres?.join(', '),
            Status: p.status,
            Language: p.language,
            Network: p.network?.name || p.webChannel?.name,
            Rating: p.rating?.average,
          },
          {
            image: p.image?.medium,
            date: p.premiered,
            dateLabel: 'Premiered',
            description: p.summary,
          },
        ),
      ),
    );
  },
  async nutrition({ barcode }) {
    let d;
    try {
      d = await json(
        address(
          'https://world.openfoodfacts.org/api/v2/product/' + barcode + '.json',
          {
            fields:
              'product_name,product_name_en,brands,nutriments,allergens_tags,nutrition_data_per,quantity,image_front_small_url,last_modified_t',
          },
        ),
      );
    } catch (e) {
      if (String(e).includes('HTTP 404')) return result([]);
      throw e;
    }
    if (!d.status || !d.product) return result([]);
    const p = d.product,
      n = p.nutriments || {};
    const f: Record<string, unknown> = {
      Brand: p.brands,
      Barcode: barcode,
      Pack: p.quantity,
      'Nutrient basis': 'per 100 g / 100 ml as applicable',
      Allergens: p.allergens_tags
        ?.map((a: string) => a.replace(/^en:/, ''))
        .join(', '),
    };
    for (const [key, label] of Object.entries({
      'energy-kcal': 'Energy (kcal)',
      fat: 'Fat (g)',
      'saturated-fat': 'Saturated fat (g)',
      carbohydrates: 'Carbohydrates (g)',
      sugars: 'Sugars (g)',
      proteins: 'Protein (g)',
      salt: 'Salt (g)',
    }))
      f[label] = n[key + '_100g'];
    return result([
      record(
        'Open Food Facts',
        p.product_name_en || p.product_name,
        'https://world.openfoodfacts.org/product/' + barcode,
        f,
        {
          image: p.image_front_small_url,
          date: p.last_modified_t
            ? new Date(p.last_modified_t * 1000).toISOString()
            : undefined,
          dateLabel: 'Record updated',
        },
      ),
    ]);
  },
  async recipes({ q }) {
    const d = await json(
      address('https://en.wikibooks.org/w/api.php', {
        action: 'query',
        list: 'search',
        srnamespace: 102,
        srsearch: q || 'recipe',
        srlimit: 18,
        format: 'json',
      }),
    );
    return result(
      rows(d.query.search).map((p) =>
        record(
          'Wikibooks Cookbook',
          String(p.title).replace(/^Cookbook:/, ''),
          'https://en.wikibooks.org/wiki/' +
            encodeURIComponent(p.title.replaceAll(' ', '_')),
          { Words: p.wordcount },
          { description: p.snippet, date: p.timestamp, dateLabel: 'Revised' },
        ),
      ),
    );
  },
};
