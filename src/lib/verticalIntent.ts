export type VerticalKey =
  | 'photos'
  | 'videos'
  | 'news'
  | 'short-videos'
  | 'shopping'
  | 'forums'
  | 'books'
  | 'web'
  | 'maps';

export type MapIntent = {
  isMapQuery: boolean;
  placeQuery: string;
};

const EXPLICIT_MAP_PATTERNS = [
  /\b(?:map of|maps of|where is|where are|location of|directions to|route to|how far is|distance from|distance between|coordinates of|capital of|geography of|places to visit in|things to do in|hotels in|restaurants in|airport in|airports in|weather in|climate in|neighborhoods in|districts of|explore|travel to|trip to|visit)\s+([A-Za-z][A-Za-z0-9\s,'-]{1,60})/i,
  /^([A-Za-z][A-Za-z\s,'-]{2,45})\s+(?:map|location|coordinates|geography|weather|travel guide|attractions|directions|district|city|country|airport|neighborhood)$/i,
];

const NON_GEO_BLACKLIST =
  /\b(calculate|sqrt|equation|python|javascript|typescript|react|error|typeerror|stock price|market cap|10-k|revenue|earnings|side effects|dosage|symptom|vaccine|algorithm|quantum computing|biography|net worth|age of|who is|born|married|movie|song|album|lyrics|recipe|calories)\b/i;

const KNOWN_PLACE_SOLO =
  /^(?:nepal|kathmandu|pokhara|everest|mount everest|india|delhi|new delhi|mumbai|bangalore|bengaluru|tokyo|kyoto|osaka|japan|london|paris|france|new york|manhattan|san francisco|los angeles|chicago|seattle|boston|dubai|singapore|sydney|melbourne|toronto|vancouver|berlin|munich|rome|milan|barcelona|madrid|amsterdam|zurich|seoul|bangkok|bali|istanbul|cairo|nairobi|cape town|sao paulo|mexico city|sri lanka|bhutan|thimphu|tibet|lhasa|beijing|shanghai|hong kong|taipei|hanoi|kuala lumpur|jakarta|manila|hawaii|alaska|iceland|switzerland|italy|germany|spain|canada|australia|brazil|argentina|chile|peru|egypt|morocco|kenya|south africa|united kingdom|united states)$/i;

export function detectMapQuery(question: string): MapIntent {
  const clean = question.replace(/[?!.]+$/g, '').trim();
  if (!clean || clean.length > 180) {
    return { isMapQuery: false, placeQuery: '' };
  }
  if (
    NON_GEO_BLACKLIST.test(clean) &&
    !/\b(?:map of|directions to|where is|location of|coordinates of)\b/i.test(clean)
  ) {
    return { isMapQuery: false, placeQuery: '' };
  }

  for (const re of EXPLICIT_MAP_PATTERNS) {
    const m = clean.match(re);
    if (m?.[1]) {
      const place = m[1]
        .replace(
          /\b(?:located|situated|in the world|right now|today|tomorrow|this week|please)\b/gi,
          '',
        )
        .replace(/[,;:\s]+$/, '')
        .trim();
      if (place.length >= 2 && place.length <= 65) {
        return { isMapQuery: true, placeQuery: place };
      }
    }
  }

  if (KNOWN_PLACE_SOLO.test(clean)) {
    return { isMapQuery: true, placeQuery: clean };
  }

  return { isMapQuery: false, placeQuery: '' };
}

export type VerticalConfig = {
  key: VerticalKey;
  label: string;
  recommended: boolean;
  inMore?: boolean;
};

export function getVerticalTabsForQuery(question: string): {
  mapIntent: MapIntent;
  primaryTabs: VerticalConfig[];
  moreTabs: VerticalConfig[];
  tabs: VerticalConfig[];
} {
  const q = question.trim();
  const mapIntent = detectMapQuery(q);

  const isShopping =
    /\b(buy|price|cost|best|review|reviews|cheap|budget|laptop|phone|iphone|samsung|headphones|camera|watch|shoe|sneaker|tv|monitor|keyboard|product|compare|vs|deal|discount|specs)\b/i.test(
      q,
    );
  const isBooks =
    /\b(book|books|novel|author|literature|history|philosophy|biography|science|physics|biology|economics|politics|theory|study|guide|textbook|read|summary|classic)\b/i.test(
      q,
    );
  const isNews =
    /\b(news|latest|today|2025|2026|election|mayor|president|prime minister|war|flood|earthquake|crisis|policy|update|breaking|announced|launch|match|score|cricket|football|shah|government)\b/i.test(
      q,
    );
  const isForums =
    /\b(how to|error|bug|fix|opinion|worth it|vs|compare|programming|code|linux|docker|react|python|career|salary|interview|experience|reddit|discussion)\b/i.test(
      q,
    );
  const isVisual =
    /\b(photo|image|picture|design|architecture|animal|plant|car|city|country|landmark|person|celebrity|politician|mayor|art|fashion|food|dish|space|planet|nebula)\b/i.test(
      q,
    );

  // Matches Google Search bar: Images | Videos | News | Short videos | Shopping | More (Forums, Books, Web, Maps)
  const primaryTabs: VerticalConfig[] = [
    { key: 'photos', label: 'Images', recommended: isVisual || mapIntent.isMapQuery || isShopping || isNews },
    { key: 'videos', label: 'Videos', recommended: isNews || isVisual || isShopping },
    { key: 'news', label: 'News', recommended: isNews },
    { key: 'short-videos', label: 'Short videos', recommended: isVisual || isNews },
    { key: 'shopping', label: 'Shopping', recommended: isShopping },
  ];

  const moreTabs: VerticalConfig[] = [
    { key: 'forums', label: 'Forums', recommended: isForums, inMore: true },
    { key: 'books', label: 'Books', recommended: isBooks, inMore: true },
    { key: 'web', label: 'Web', recommended: true, inMore: true },
  ];

  if (mapIntent.isMapQuery) {
    moreTabs.push({
      key: 'maps',
      label: 'Maps',
      recommended: true,
      inMore: true,
    });
  }

  return {
    mapIntent,
    primaryTabs,
    moreTabs,
    tabs: [...primaryTabs, ...moreTabs],
  };
}
