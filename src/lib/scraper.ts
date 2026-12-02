import { Readability } from '@mozilla/readability';
import { readPublicURL } from './publicWeb';

export default class Scraper {
  static async scrape(url: string) {
    try {
      const response = await readPublicURL(url);
      if (
        !response.ok ||
        !response.headers.get('content-type')?.includes('html')
      )
        throw new Error('Unreadable source');
      const { JSDOM } = await import('jsdom');
      const dom = new JSDOM(await response.text(), { url });
      try {
        const article = new Readability(dom.window.document).parse();
        const title = article?.title || dom.window.document.title || url;
        return {
          title,
          content:
            '# ' +
            title +
            '\n\n' +
            (article?.textContent || '').trim().slice(0, 50000),
        };
      } finally {
        dom.window.close();
      }
    } catch {
      return { title: 'Source unavailable', content: '' };
    }
  }
}
