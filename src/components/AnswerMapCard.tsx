'use client';

import 'leaflet/dist/leaflet.css';
import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import type { Map as LeafletMap, LayerGroup } from 'leaflet';

export type MapPlace = {
  name: string;
  detail: string;
  lat: number;
  lon: number;
  country?: string;
  population?: number;
  elevation?: number;
  timezone?: string;
  osmUrl: string;
};

export default function AnswerMapCard({
  placeQuery,
  compact = false,
}: {
  placeQuery: string;
  compact?: boolean;
}) {
  const [places, setPlaces] = useState<MapPlace[] | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('/api/answer-verticals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'map', q: placeQuery }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) {
          setPlaces(Array.isArray(data?.places) ? data.places : []);
          setSelectedIdx(0);
        }
      })
      .catch(() => {
        if (!cancelled) setPlaces([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [placeQuery]);

  const active = places?.[selectedIdx];

  useEffect(() => {
    if (!active || !hostRef.current) return;
    let disposed = false;

    import('leaflet')
      .then((L) => {
        if (disposed || !hostRef.current) return;
        if (!mapRef.current) {
          const map = L.map(hostRef.current, { scrollWheelZoom: false }).setView(
            [active.lat, active.lon],
            11,
          );
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          }).addTo(map);
          mapRef.current = map;
          layerRef.current = L.layerGroup().addTo(map);
          setMapReady(true);
        }

        const map = mapRef.current;
        const group = layerRef.current;
        if (!map || !group || !places?.length) return;
        group.clearLayers();

        places.forEach((p, idx) => {
          const isSelected = idx === selectedIdx;
          const marker = L.circleMarker([p.lat, p.lon], {
            radius: isSelected ? 9 : 6,
            weight: 2,
            color: isSelected ? '#0f766e' : '#334155',
            fillColor: isSelected ? '#14b8a6' : '#94a3b8',
            fillOpacity: 0.95,
          }).addTo(group);
          marker.bindPopup(
            `<strong>${p.name}</strong>${p.detail ? `<br/>${p.detail}` : ''}`,
          );
          if (isSelected) marker.openPopup();
        });

        map.setView([active.lat, active.lon], compact ? 11 : 12);
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
    };
  }, [active, places, selectedIdx, compact]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  if (loading) {
    return (
      <div className="q-map-card q-map-skeleton" role="status">
        Loading interactive map for {placeQuery}…
      </div>
    );
  }

  if (!places?.length || !active) return null;

  return (
    <section
      className="q-map-card"
      aria-label={`Interactive map of ${active.name}`}
    >
      <div className="q-map-head">
        <div className="q-map-title">
          <MapPin size={15} />
          <div>
            <strong>
              {active.name}
              {active.detail ? ` · ${active.detail}` : ''}
            </strong>
            <small>
              {active.lat.toFixed(4)}°, {active.lon.toFixed(4)}°
              {active.population
                ? ` · Pop. ${active.population.toLocaleString()}`
                : ''}
              {active.elevation !== undefined
                ? ` · Elev. ${Math.round(active.elevation)} m`
                : ''}
              {active.timezone ? ` · ${active.timezone}` : ''}
            </small>
          </div>
        </div>
        <div className="q-map-links">
          <a href={active.osmUrl} target="_blank" rel="noopener noreferrer">
            OpenStreetMap <ExternalLink size={12} />
          </a>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${active.lat},${active.lon}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation size={12} /> Directions
          </a>
        </div>
      </div>

      <div
        ref={hostRef}
        className={compact ? 'q-map-canvas q-map-compact' : 'q-map-canvas'}
        data-ready={mapReady ? 'true' : undefined}
      />

      {places.length > 1 && (
        <div className="q-map-pins" role="group" aria-label="Related map locations">
          {places.map((p, idx) => (
            <button
              key={`${p.name}-${idx}`}
              type="button"
              className={idx === selectedIdx ? 'q-map-pin-active' : ''}
              onClick={() => setSelectedIdx(idx)}
            >
              <MapPin size={12} />
              <span>
                {p.name}
                {p.detail ? `, ${p.detail.split(',')[0]}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
