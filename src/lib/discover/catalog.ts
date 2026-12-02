import type { Edition, Topic } from './model';
export type DeskTopic = Topic | 'general' | 'fact-checks' | 'local';
export type Source = {
  id: string;
  name: string;
  url: string;
  hosts: string[];
  topic: DeskTopic;
  edition?: Edition;
  publisher?: string;
};
function feed(
  id: string,
  name: string,
  url: string,
  hosts: string,
  topic: DeskTopic,
  edition?: Edition,
): Source {
  return { id, name, url, hosts: hosts.split(' '), topic, edition };
}
export const sources: Source[] = [
  feed(
    'bbc-hi',
    'BBC News हिन्दी',
    'https://feeds.bbci.co.uk/hindi/rss.xml',
    'bbc.com bbc.co.uk',
    'general',
    'HI',
  ),
  feed(
    'fr24-fr',
    'France 24',
    'https://www.france24.com/fr/rss',
    'france24.com',
    'general',
    'FR',
  ),
  feed(
    'tagesschau',
    'tagesschau',
    'https://www.tagesschau.de/xml/rss2/',
    'tagesschau.de',
    'general',
    'DE',
  ),
  feed(
    'ebc',
    'Agência Brasil',
    'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml',
    'ebc.com.br',
    'general',
    'BR',
  ),
  feed(
    'nhk',
    'NHK',
    'https://news.web.nhk/n-data/conf/na/rss/cat0.xml',
    'news.web.nhk nhk.or.jp',
    'general',
    'JP',
  ),
  feed(
    'globalnews',
    'Global News',
    'https://globalnews.ca/feed/',
    'globalnews.ca',
    'general',
    'CA',
  ),
  feed(
    'allafrica',
    'allAfrica',
    'https://allafrica.com/tools/headlines/rdf/southafrica/headlines.rdf',
    'allafrica.com',
    'general',
    'ZA',
  ),
  feed(
    'capital',
    'Capital News',
    'https://www.capitalfm.co.ke/news/feed/',
    'capitalfm.co.ke capitalfm.africa',
    'general',
    'KE',
  ),
  feed(
    'dawn',
    'Dawn',
    'https://www.dawn.com/feeds/home',
    'dawn.com',
    'general',
    'PK',
  ),
  feed(
    'hindu',
    'The Hindu',
    'https://www.thehindu.com/news/national/feeder/default.rss',
    'thehindu.com',
    'general',
    'IN',
  ),
  feed(
    'ie',
    'The Indian Express',
    'https://indianexpress.com/section/india/feed/',
    'indianexpress.com',
    'general',
    'IN',
  ),
  feed(
    'ndtv',
    'NDTV',
    'https://feeds.feedburner.com/ndtvnews-top-stories',
    'ndtv.com',
    'general',
    'IN',
  ),
  feed(
    'bbc',
    'BBC News',
    'https://feeds.bbci.co.uk/news/world/rss.xml',
    'bbc.co.uk bbc.com',
    'world',
  ),
  feed(
    'guardian',
    'The Guardian',
    'https://www.theguardian.com/world/rss',
    'theguardian.com',
    'world',
  ),
  feed(
    'aj',
    'Al Jazeera',
    'https://www.aljazeera.com/xml/rss/all.xml',
    'aljazeera.com',
    'world',
  ),
  feed('dw', 'DW', 'https://rss.dw.com/rdf/rss-en-all', 'dw.com', 'world'),
  feed(
    'france24',
    'France 24',
    'https://www.france24.com/en/rss',
    'france24.com',
    'world',
  ),
  feed(
    'npr',
    'NPR',
    'https://feeds.npr.org/1001/rss.xml',
    'npr.org',
    'general',
    'US',
  ),
  feed(
    'bbc-uk',
    'BBC News',
    'https://feeds.bbci.co.uk/news/uk/rss.xml',
    'bbc.co.uk bbc.com',
    'general',
    'GB',
  ),
  feed(
    'abc',
    'ABC News Australia',
    'https://www.abc.net.au/news/feed/2942460/rss.xml',
    'abc.net.au',
    'general',
    'AU',
  ),
  feed(
    'cna',
    'CNA',
    'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml',
    'channelnewsasia.com',
    'general',
    'SG',
  ),
  feed(
    'theverge',
    'The Verge',
    'https://www.theverge.com/rss/index.xml',
    'theverge.com',
    'tech',
  ),
  feed('wired', 'WIRED', 'https://www.wired.com/feed/rss', 'wired.com', 'tech'),
  feed(
    'ie-tech',
    'The Indian Express',
    'https://indianexpress.com/section/technology/feed/',
    'indianexpress.com',
    'tech',
    'IN',
  ),
  feed(
    'bbc-tech',
    'BBC News',
    'https://feeds.bbci.co.uk/news/technology/rss.xml',
    'bbc.co.uk bbc.com',
    'tech',
  ),
  feed(
    'sciencenews',
    'Science News',
    'https://www.sciencenews.org/feed',
    'sciencenews.org',
    'science',
  ),
  feed('nasa', 'NASA', 'https://www.nasa.gov/feed/', 'nasa.gov', 'science'),
  feed(
    'esa',
    'European Space Agency',
    'https://www.esa.int/rssfeed/TopNews',
    'esa.int',
    'science',
  ),
  feed(
    'bbc-biz',
    'BBC News',
    'https://feeds.bbci.co.uk/news/business/rss.xml',
    'bbc.co.uk bbc.com',
    'finance',
  ),
  feed(
    'guardian-biz',
    'The Guardian',
    'https://www.theguardian.com/business/rss',
    'theguardian.com',
    'finance',
  ),
  feed(
    'bbc-health',
    'BBC News',
    'https://feeds.bbci.co.uk/news/health/rss.xml',
    'bbc.co.uk bbc.com',
    'health',
  ),
  feed(
    'guardian-health',
    'The Guardian',
    'https://www.theguardian.com/society/health/rss',
    'theguardian.com',
    'health',
  ),
  feed(
    'guardian-climate',
    'The Guardian',
    'https://www.theguardian.com/environment/climate-crisis/rss',
    'theguardian.com',
    'climate',
  ),
  feed(
    'bbc-env',
    'BBC News',
    'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    'bbc.co.uk bbc.com',
    'climate',
  ),
  feed(
    'bbc-sport',
    'BBC Sport',
    'https://feeds.bbci.co.uk/sport/rss.xml',
    'bbc.co.uk bbc.com',
    'sports',
  ),
  feed(
    'guardian-sport',
    'The Guardian',
    'https://www.theguardian.com/sport/rss',
    'theguardian.com',
    'sports',
  ),
  feed(
    'guardian-art',
    'The Guardian',
    'https://www.theguardian.com/artanddesign/rss',
    'theguardian.com',
    'art',
  ),
  feed(
    'bbc-art',
    'BBC News',
    'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml',
    'bbc.co.uk bbc.com',
    'art',
  ),
  feed(
    'variety',
    'Variety',
    'https://variety.com/feed/',
    'variety.com',
    'entertainment',
  ),
  feed(
    'guardian-film',
    'The Guardian',
    'https://www.theguardian.com/film/rss',
    'theguardian.com',
    'entertainment',
  ),
  feed(
    'alt',
    'Alt News',
    'https://www.altnews.in/feed/',
    'altnews.in',
    'fact-checks',
  ),
  feed(
    'fullfact',
    'Full Fact',
    'https://fullfact.org/feed/',
    'fullfact.org',
    'fact-checks',
  ),
  feed(
    'factcheck',
    'FactCheck.org',
    'https://www.factcheck.org/feed/',
    'factcheck.org',
    'fact-checks',
  ),
];
export function matchesHost(url: string, hosts: string[]) {
  try {
    const u = new URL(url);
    return (
      u.protocol === 'https:' &&
      hosts.some((h) => u.hostname === h || u.hostname.endsWith('.' + h))
    );
  } catch {
    return false;
  }
}
const cities: Record<string, string> = {
  mumbai: 'mumbai',
  delhi: 'delhi',
  'new delhi': 'delhi',
  pune: 'pune',
  chennai: 'chennai',
  bengaluru: 'bangalore',
  bangalore: 'bangalore',
  kolkata: 'kolkata',
  hyderabad: 'hyderabad',
  ahmedabad: 'ahmedabad',
  chandigarh: 'chandigarh',
  lucknow: 'lucknow',
};
export function citySource(place: string, edition: Edition) {
  const slug = cities[place.toLowerCase()];
  return edition === 'IN' && typeof slug === 'string'
    ? feed(
        'local-' + slug,
        'The Indian Express',
        'https://indianexpress.com/section/cities/' + slug + '/feed/',
        'indianexpress.com',
        'local',
        'IN',
      )
    : null;
}
