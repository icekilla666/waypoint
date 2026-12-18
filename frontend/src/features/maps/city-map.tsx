'use client';

import { divIcon, latLngBounds, type Marker as LeafletMarker } from 'leaflet';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  ZoomControl,
} from 'react-leaflet';

import { Button } from '@/components/ui/button';
import type { City } from '@/features/cities/cities.api';

export type MapFocus = { id: string | null; revision: number };

function Viewport({
  cities,
  focus,
  markers,
}: {
  cities: City[];
  focus: MapFocus;
  markers: RefObject<Map<string, LeafletMarker>>;
}) {
  const map = useMap();
  useEffect(() => {
    const city = cities.find((city) => city.id === focus.id);
    if (city) {
      map.setView(
        [city.latitude, city.longitude],
        Math.max(11, map.getZoom()),
        { animate: false },
      );
      markers.current.get(city.id)?.openPopup();
    } else {
      map.fitBounds(
        latLngBounds(cities.map((city) => [city.latitude, city.longitude])),
        { padding: [32, 32], maxZoom: 10, animate: false },
      );
    }
  }, [map, cities, focus, markers]);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export function CityMap({
  tripId,
  cities,
  focus,
}: {
  tripId: string;
  cities: City[];
  focus: MapFocus;
}) {
  const markers = useRef(new Map<string, LeafletMarker>());
  const [tileError, setTileError] = useState(false);
  const [tileRevision, setTileRevision] = useState(0);
  const points = useMemo(
    () =>
      cities.map((city, index) => ({
        city,
        icon: divIcon({
          className: 'waypoint-city-marker',
          html: `<span>${index + 1}</span>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -18],
        }),
      })),
    [cities],
  );
  if (!cities.length) return null;
  return (
    <div>
      {tileError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-destructive/5 p-4">
          <p role="alert" className="text-xs leading-6 text-destructive">
            Не удалось загрузить часть карты, попробуйте повторить загрузку
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              setTileError(false);
              setTileRevision((value) => value + 1);
            }}
          >
            Загрузить карту ещё раз
          </Button>
        </div>
      )}
      <div
        role="region"
        aria-label="Карта выбранных городов"
        className="relative isolate overflow-hidden rounded-2xl border border-border"
      >
        <MapContainer
          className="h-[26rem] w-full bg-secondary sm:h-[34rem] lg:h-[40rem]"
          bounds={latLngBounds(
            cities.map((city) => [city.latitude, city.longitude]),
          )}
          boundsOptions={{ padding: [32, 32], maxZoom: 10 }}
          minZoom={1}
          maxZoom={19}
          maxBounds={[
            [-85.05, -180],
            [85.05, 180],
          ]}
          maxBoundsViscosity={1}
          zoomControl={false}
          scrollWheelZoom={false}
        >
          <ZoomControl
            position="topleft"
            zoomInTitle="Приблизить"
            zoomOutTitle="Отдалить"
          />
          <TileLayer
            key={tileRevision}
            url={`/api/trips/${encodeURIComponent(tripId)}/map/tiles/{z}/{x}/{y}`}
            maxZoom={19}
            noWrap
            keepBuffer={1}
            updateWhenIdle
            updateWhenZooming={false}
            attribution={
              'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> | <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>'
            }
            eventHandlers={{ tileerror: () => setTileError(true) }}
          />
          <Viewport cities={cities} focus={focus} markers={markers} />
          {points.map(({ city, icon }) => (
            <Marker
              key={city.id}
              position={[city.latitude, city.longitude]}
              icon={icon}
              title={city.name}
              alt={city.name}
              ref={(marker) => {
                if (marker) markers.current.set(city.id, marker);
                else markers.current.delete(city.id);
              }}
            >
              <Popup>
                <p className="break-words font-bold">{city.name}</p>
                <p className="break-words text-xs">
                  {[city.region, city.country].filter(Boolean).join(', ')}
                </p>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
