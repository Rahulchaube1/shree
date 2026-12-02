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
const lookups: Record<string, Lookup> = {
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
    checkedAt: item.value.checkedAt || new Date(item.time).toISOString(),
    stale: item.stale || !!item.value.stale,
  };
}
