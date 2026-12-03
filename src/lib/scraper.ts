import { Readability } from '@mozilla/readability';
import { readPublicURL } from './publicWeb';

export default class Scraper {
  static async scrape(url: string, signal?: AbortSignal) {
    try {
      const response = await readPublicURL(url, undefined, undefined, signal);
      if (
        !response.ok ||
        !response.headers.get('content-type')?.includes('html')
      )
        throw new Error('Unreadable source');
      const { JSDOM, VirtualConsole } = await import('jsdom');
      const dom = new JSDOM(await response.text(), {
        url,
        virtualConsole: new VirtualConsole(),
      });
      try {
        const doc = dom.window.document;
        const publishedAt =
          doc
            .querySelector(
              'meta[property="article:published_time"], meta[name="citation_publication_date"], meta[itemprop="datePublished"]',
            )
            ?.getAttribute('content') || undefined;
        const article = new Readability(doc).parse();
        const title = article?.title || dom.window.document.title || url;
        const body = (article?.textContent || '').trim().slice(0, 50000);
        return {
          title,
          publishedAt,
          body,
          content: '# ' + title + '\n\n' + body,
        };
      } finally {
        dom.window.close();
      }
    } catch {
      return { title: 'Source unavailable', body: '', content: '' };
    }
  }
}
