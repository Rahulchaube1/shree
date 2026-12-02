'use client';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { ExplorePlace } from '@/lib/sectors/travel/explore-types';
export type MapChoice = ExplorePlace & { tag?: string };
export type ViewBox = {
  west: number;
  east: number;
  south: number;
  north: number;
};
export default function ExploreMap({
  origins,
  points,
  focus,
  onSelect,
  onArea,
}: {
  origins: ExplorePlace[];
  points: MapChoice[];
  focus: string;
  onSelect: (s: string) => void;
  onArea: (b: ViewBox) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    map = useRef<L.Map>(),
    layer = useRef<L.LayerGroup>();
  const [ready, setup] = useState(false),
    [tiles, missing] = useState(false);
  const select = useRef(onSelect);
  select.current = onSelect;
  useEffect(() => {
    if (!host.current) return;
    const m = L.map(host.current, {
        scrollWheelZoom: false,
        minZoom: 1,
        maxZoom: 17,
        worldCopyJump: true,
      }),
      g = L.layerGroup().addTo(m);
    map.current = m;
    layer.current = g;
    m.setView([23, 40], 2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    })
      .on('tileerror', () => missing(true))
      .on('tileload', () => missing(false))
      .addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(host.current);
    setup(true);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = undefined;
      layer.current = undefined;
    };
  }, []);
  const originOrigin = origins.map((o) => o.code).join(',');
  const coords = useRef(origins);
  coords.current = origins;
  useEffect(() => {
    if (!ready || !coords.current.length) return;
    const v = coords.current;
    if (v.length === 1) map.current!.setView([v[0].lat, v[0].lon], 3);
    else
      map.current!.fitBounds(
        v.map((o) => [o.lat, o.lon]),
        { maxZoom: 4, padding: [25, 25] },
      );
  }, [ready, originOrigin]);
  useEffect(() => {
    if (!ready || !map.current || !layer.current) return;
    const g = layer.current,
      m = map.current;
    const labels: {
      p: MapChoice;
      marker: L.CircleMarker;
      caption: HTMLElement;
      permanent?: boolean;
    }[] = [];
    g.clearLayers();
    for (const p of points) {
      const marked = p.code === focus,
        marker = L.circleMarker([p.lat, p.lon], {
          radius: marked ? 8 : 5,
          color: marked ? '#fff7e9' : '#703b22',
          weight: marked ? 3 : 1,
          fillColor: marked ? '#bc5e2d' : '#e5b795',
          fillOpacity: 1,
        }).addTo(g);
      const caption = document.createElement('span');
      caption.textContent = p.name + (p.tag ? ' · ' + p.tag : '');
      labels.push({ p, marker, caption });
      marker.on('click', () => select.current(p.code));
      if (marked) marker.bringToFront();
    }
    for (const p of origins) {
      const n = document.createElement('span');
      n.textContent = 'From ' + p.code;
      L.circleMarker([p.lat, p.lon], {
        radius: 7,
        color: '#343232',
        fillColor: '#fff2cd',
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip(n, {
          direction: 'bottom',
          permanent: true,
          className: 'qx-map-label',
        })
        .addTo(g);
    }
    function placeLabels() {
      const reserved: { x: number; y: number; w: number }[] = origins.map(
        (o) => {
          const a = m!.latLngToContainerPoint([o.lat, o.lon]);
          return { x: a.x, y: a.y + 16, w: 72 };
        },
      );
      const size = m!.getSize();
      for (const item of labels.sort(
        (a, b) => Number(b.p.code === focus) - Number(a.p.code === focus),
      )) {
        const z = m!.latLngToContainerPoint(item.marker.getLatLng()),
          w = Math.min(210, 16 + (item.caption.textContent?.length || 0) * 6),
          y = z.y - 18;
        const fits =
          z.x >= w / 2 && z.x <= size.x - w / 2 && y > 22 && y < size.y - 12;
        const clear = !reserved.some(
          (box) =>
            Math.abs(z.x - box.x) < (w + box.w) / 2 + 4 &&
            Math.abs(y - box.y) < 23,
        );
        const permanent =
          item.p.code === focus || Boolean(item.p.tag && fits && clear);
        if (permanent) reserved.push({ x: z.x, y, w });
        if (permanent === item.permanent) continue;
        item.marker
          .unbindTooltip()
          .bindTooltip(item.caption, {
            permanent,
            direction: 'top',
            className: 'qx-map-label',
            offset: [0, -4],
          });
        item.permanent = permanent;
      }
    }
    placeLabels();
    m.on('moveend zoomend resize', placeLabels);
    return () => {
      m.off('moveend zoomend resize', placeLabels);
    };
  }, [ready, points, origins, focus]);
  return (
    <section className="qx-map" aria-label="Interactive destination map">
      <div className="qx-map-actions">
        <button
          type="button"
          onClick={() => {
            const b = map.current?.getBounds();
            if (b) {
              onArea({
                west: b.getWest(),
                east: b.getEast(),
                north: b.getNorth(),
                south: b.getSouth(),
              });
            }
          }}
          disabled={!ready}
        >
          Search this map area
        </button>
        <button
          disabled={!ready || !points.length}
          type="button"
          onClick={() => {
            if (points.length)
              map.current?.fitBounds(
                points.map((v) => [v.lat, v.lon]),
                { maxZoom: 7, padding: [24, 24] },
              );
          }}
        >
          Fit destinations
        </button>
      </div>
      <div
        className="qx-map-canvas"
        ref={host}
        aria-label="Destination markers"
      />
      {tiles && (
        <p className="qx-map-msg">
          Map tiles are unavailable. The destination list and airport
          coordinates are still available.
        </p>
      )}
    </section>
  );
}
