'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { Map as LeafletMap, LayerGroup, CircleMarker } from 'leaflet';
import type { TravelMapData } from '@/lib/sectors/types';
export default function TravelMap({ data }: { data: TravelMapData }) {
  const host = useRef<HTMLDivElement>(null),
    mapRef = useRef<LeafletMap | null>(null),
    layers = useRef<LayerGroup | null>(null),
    markers = useRef<CircleMarker[]>([]);
  const [ready, setReady] = useState(false),
    [unavailable, fail] = useState(false);
  useEffect(() => {
    let disposed = false;
    import('leaflet')
      .then((L) => {
        if (disposed || !host.current) return;
        const map = L.map(host.current, { scrollWheelZoom: false }).setView(
          [20, 0],
          2,
        );
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        })
          .on('tileerror', () => {
            if (!disposed) fail(true);
          })
          .addTo(map);
        mapRef.current = map;
        layers.current = L.layerGroup().addTo(map);
        setReady(true);
      })
      .catch(() => {
        if (!disposed) fail(true);
      });
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layers.current = null;
    };
  }, []);
  const initial = useRef(true);
  useEffect(() => {
    if (!ready) return;
    let disposed = false;
    import('leaflet').then((L) => {
      const map = mapRef.current,
        group = layers.current;
      if (disposed || !map || !group) return;
      const pins = data.pins.filter(
        (p) =>
          Number.isFinite(p.lat) &&
          Number.isFinite(p.lon) &&
          Math.abs(p.lat) <= 90 &&
          Math.abs(p.lon) <= 180,
      );
      group.clearLayers();
      const coords = pins.map((p) => [p.lat, p.lon] as [number, number]);
      if (data.route && coords.length > 1)
        L.polyline(coords, {
          color: '#99512c',
          weight: 3,
          dashArray: '6 6',
        }).addTo(group);
      markers.current = pins.map((p, i) => {
        const node = document.createElement('span');
        node.textContent = [p.label, p.detail].filter(Boolean).join(' · ');
        return L.circleMarker(coords[i], {
          radius: 7,
          weight: 2,
          color: '#6a351a',
          fillColor: '#ec9555',
          fillOpacity: 1,
        })
          .bindPopup(node)
          .addTo(group);
      });
      if (initial.current && coords.length) {
        if (coords.length === 1) map.setView(coords[0], 12);
        else
          map.fitBounds(L.latLngBounds(coords), {
            padding: [26, 26],
            maxZoom: 13,
          });
        initial.current = false;
      }
    });
    return () => {
      disposed = true;
    };
  }, [data, ready]);
  const valid = data.pins.filter(
    (p) =>
      Number.isFinite(p.lat) &&
      Number.isFinite(p.lon) &&
      Math.abs(p.lat) <= 90 &&
      Math.abs(p.lon) <= 180,
  );
  if (!valid.length) return null;
  const first = valid[0],
    osm =
      'https://www.openstreetmap.org/?mlat=' +
      first.lat +
      '&mlon=' +
      first.lon +
      '#map=13/' +
      first.lat +
      '/' +
      first.lon;
  return (
    <section className="qt-map">
      <div className="qt-map-head">
        <h3>{data.title}</h3>
        <select
          aria-label="Show a location on the map"
          value=""
          onChange={(e) => {
            const p = valid[Number(e.target.value)];
            if (p) {
              mapRef.current?.setView([p.lat, p.lon], 14);
              markers.current[Number(e.target.value)]?.openPopup();
            }
          }}
        >
          <option value="">Find a pin ({valid.length})</option>
          {valid.map((p, i) => (
            <option key={i} value={i}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
      <div
        className="qt-map-canvas"
        role="region"
        aria-label={data.title + ' interactive map'}
        ref={host}
      />
      <div className="qt-map-footer">
        {data.route && <span>Dashed line connects scheduled stops.</span>}
        {unavailable && <span>Some map tiles could not load.</span>}
        <a href={osm} target="_blank" rel="noreferrer">
          Open full map ↗
        </a>
        {data.trafficUrl && (
          <a href={data.trafficUrl} target="_blank" rel="noreferrer">
            Traffic overlay ↗
          </a>
        )}
      </div>
    </section>
  );
}
