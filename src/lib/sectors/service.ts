import 'server-only';
import { feedCache } from '../discover/cache';
import { research } from './research';
import { civic } from './civic';
import { catalogues } from './catalogues';
import { observationsDesk } from './observations';
import { places } from './places';
import { coverage } from './coverage';
import { industry } from './industry';
import type { Lookup, Results, Values } from './types';
import type { Mode } from './catalog';
import { publisherFeeds, checkPublicationNotice } from './publisher-feeds';
import { publicRecords } from './public-records';
import { indicators } from './indicators';
import { fingerprint, checkRecord } from './provenance';
import { airportBoard, fareCalendar, flightStatus } from './travel/flights';
import { exploreRecords } from './travel/explore';
import { essentials } from './travel/arrival';
import { groundTickets, railJourneys } from './travel/ground';
import { stationBoard } from './travel/boards';
import { placeMap, roadTraffic } from './travel/maps';
import { travelStories } from './travel/stories';
import { deepTools } from './deep-tools';
const newSources = {
  ...publisherFeeds,
  ...publicRecords,
  ...indicators,
  ...deepTools,
  'trip-essentials': essentials,
  'fare-calendar': fareCalendar,
  'airport-board': airportBoard,
  'ground-tickets': groundTickets,
  'rail-journeys': railJourneys,
  'station-board': stationBoard,
  'flight-status': flightStatus,
  'place-map': placeMap,
  'road-traffic': roadTraffic,
  'travel-stories': travelStories,
};

// These adapters fetch the displayed records directly from a publisher on every call.
const checkable = new Set([
  ...Object.keys(newSources),
  'flights',
  'hotels',
  'destinations',
  'papers',
  'trials',
  'quakes',
  'macro',
  'rates',
  'forests',
  'renewables',
  'houseprices',
  'yields',
  'sales',
  'nutrition',
  'software',
  'repos',
  'models',
  'journals',
  'universities',
  'salary',
  'species',
  'shows',
  'recipes',
  'books',
  'medicines',
  'conditions',
  'edu-spending',
]);
export async function verify(
  m: Mode,
  values: Values,
  id: string,
  snapshot: string,
  sourceKey?: string,
) {
  if (!checkable.has(m.id)) return { status: 'unavailable' };
  if (m.id === 'publication-updates' && sourceKey) {
    if (!/^10\.\d{4,9}\/[^\s?#\u0000-\u001f]{1,230}$/i.test(sourceKey))
      return { status: 'unavailable' };
    return checkRecord(
      await checkPublicationNotice(sourceKey, values.kind),
      id,
      snapshot,
    );
  }
  return checkRecord(await lookups[m.id](values), id, snapshot);
}
const lookups: Record<string, Lookup> = {
  explore: exploreRecords,
  ...newSources,
  ...research,
  ...civic,
  ...observationsDesk,
  ...places,
  ...coverage,
  ...industry,
  ...catalogues,
};
const fast = feedCache<Results>(20000, 180000, 96);
const regular = feedCache<Results>(60000, 600000, 160);
const catalogue = feedCache<Results>(300000, 1800000, 240);
export async function lookup(
  slug: string,
  m: Mode,
  values: Values,
): Promise<Results> {
  const cache =
    m.refresh > 0 && m.refresh <= 30
      ? fast
      : m.refresh && m.refresh <= 120
        ? regular
        : catalogue;
  const item = await cache(JSON.stringify([slug, m.id, values]), () =>
    lookups[m.id](values),
  );
  return {
    ...item.value,
    items:
      checkable.has(m.id) && !item.stale && !item.value.stale
        ? item.value.items.map((p) =>
            p.verifiable === false ? p : { ...p, snapshot: fingerprint(p) },
          )
        : item.value.items,
    checkedAt: item.value.checkedAt || new Date(item.time).toISOString(),
    stale: item.stale || !!item.value.stale,
  };
}
