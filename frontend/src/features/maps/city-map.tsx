'use client';

import {
  AttributionControl,
  Layer,
  Map,
  Marker,
  NavigationControl,
  Popup,
  Source,
  useMap,
} from '@vis.gl/react-maplibre';
import * as maplibre from 'maplibre-gl';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { City } from '@/features/cities/cities.api';
import type { TripRoute } from './routes.api';

maplibre.setWorkerUrl(
  new URL(
    'maplibre-gl/dist/maplibre-gl-worker.mjs',
    import.meta.url,
  ).toString(),
);
maplibre.setMaxParallelImageRequests(4);

export type MapFocus = { id: string | null; revision: number };

function cityBounds(cities: City[]): maplibre.LngLatBoundsLike {
  return [
    [
      Math.min(...cities.map((city) => city.longitude)),
      Math.min(...cities.map((city) => city.latitude)),
    ],
    [
      Math.max(...cities.map((city) => city.longitude)),
      Math.max(...cities.map((city) => city.latitude)),
    ],
  ];
}

function routeBounds(route: TripRoute): maplibre.LngLatBoundsLike {
  const bounds = new maplibre.LngLatBounds();
  const lines =
    route.geometry.type === 'LineString'
      ? [route.geometry.coordinates]
      : route.geometry.coordinates;
  for (const line of lines)
    for (const coordinate of line) bounds.extend(coordinate);
  return bounds;
}

function Viewport({
  cities,
  focus,
  route,
}: {
  cities: City[];
  focus: MapFocus;
  route?: TripRoute;
}) {
  const { current: map } = useMap();
  useEffect(() => {
    if (!map) return;
    const city = cities.find((city) => city.id === focus.id);
    if (city) {
      map.jumpTo({
        center: [city.longitude, city.latitude],
        zoom: Math.max(11, map.getZoom()),
      });
    } else {
      map.fitBounds(route ? routeBounds(route) : cityBounds(cities), {
        padding: 32,
        maxZoom: 10,
        duration: 0,
      });
    }
  }, [map, cities, focus, route]);
  useEffect(() => {
    if (!map) return;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export function CityMap({
  tripId,
  cities,
  focus,
  onSelect,
  route,
}: {
  tripId: string;
  cities: City[];
  focus: MapFocus;
  onSelect: (id: string) => void;
  route?: TripRoute;
}) {
  const [mapError, setMapError] = useState(false);
  const [mapRevision, setMapRevision] = useState(0);
  const [dismissedRevision, setDismissedRevision] = useState<number | null>(
    null,
  );
  const style = useMemo<maplibre.StyleSpecification>(
    () => ({
      version: 8,
      sources: {
        basemap: {
          type: 'raster',
          tiles: [
            `${window.location.origin}/api/trips/${encodeURIComponent(tripId)}/map/tiles/{z}/{x}/{y}`,
          ],
          tileSize: 256,
          minzoom: 0,
          maxzoom: 19,
          bounds: [-180, -85.05, 180, 85.05],
          attribution:
            'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> | <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>',
        },
      },
      layers: [
        {
          id: 'background',
          type: 'background',
          paint: { 'background-color': '#e3ede6' },
        },
        {
          id: 'basemap',
          type: 'raster',
          source: 'basemap',
          paint: { 'raster-fade-duration': 0 },
        },
      ],
    }),
    [tripId],
  );
  const selectedCity = cities.find((city) => city.id === focus.id);
  if (!cities.length) return null;
  return (
    <div>
      {mapError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-destructive/5 p-4">
          <p role="alert" className="text-xs leading-6 text-destructive">
            Не удалось загрузить карту, проверьте соединение и поддержку WebGL в
            браузере
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              setMapError(false);
              setMapRevision((value) => value + 1);
            }}
          >
            Загрузить карту ещё раз
          </Button>
        </div>
      )}
      <div
        role="region"
        aria-label="Карта выбранных городов"
        className="relative isolate h-[26rem] overflow-hidden rounded-2xl border border-border bg-secondary sm:h-[34rem] lg:h-[40rem]"
      >
        <Map
          key={mapRevision}
          mapLib={maplibre}
          mapStyle={style}
          initialViewState={{
            bounds: cityBounds(cities),
            fitBoundsOptions: { padding: 32, maxZoom: 10 },
          }}
          minZoom={1}
          maxZoom={19}
          maxBounds={[-180, -85.05, 180, 85.05]}
          renderWorldCopies={false}
          scrollZoom={false}
          dragRotate={false}
          touchPitch={false}
          attributionControl={false}
          locale={{
            'Map.Title': 'Карта путешествия',
            'NavigationControl.ZoomIn': 'Приблизить',
            'NavigationControl.ZoomOut': 'Отдалить',
            'AttributionControl.ToggleAttribution': 'Источники карты',
            'Popup.Close': 'Закрыть',
          }}
          onError={() => setMapError(true)}
        >
          <NavigationControl position="top-left" showCompass={false} />
          <AttributionControl compact={false} />
          <Viewport cities={cities} focus={focus} route={route} />
          {route && (
            <Source
              id="trip-route"
              type="geojson"
              data={{
                type: 'Feature',
                properties: {},
                geometry: route.geometry,
              }}
            >
              <Layer
                id="trip-route-outline"
                type="line"
                layout={{ 'line-join': 'round', 'line-cap': 'round' }}
                paint={{ 'line-color': '#ffffff', 'line-width': 8 }}
              />
              <Layer
                id="trip-route-line"
                type="line"
                layout={{ 'line-join': 'round', 'line-cap': 'round' }}
                paint={{ 'line-color': '#315c4c', 'line-width': 4 }}
              />
            </Source>
          )}
          {cities.map((city, index) => (
            <Marker
              key={city.id}
              longitude={city.longitude}
              latitude={city.latitude}
              anchor="center"
            >
              <button
                type="button"
                className="waypoint-city-marker"
                aria-label={`${index + 1} ${city.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(city.id);
                }}
              >
                {index + 1}
              </button>
            </Marker>
          ))}
          {selectedCity && dismissedRevision !== focus.revision && (
            <Popup
              longitude={selectedCity.longitude}
              latitude={selectedCity.latitude}
              anchor="bottom"
              offset={20}
              focusAfterOpen={false}
              closeOnClick={false}
              onClose={() => setDismissedRevision(focus.revision)}
            >
              <p className="break-words pr-3 font-bold">{selectedCity.name}</p>
              <p className="break-words text-xs">
                {[selectedCity.region, selectedCity.country]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </Popup>
          )}
        </Map>
      </div>
    </div>
  );
}
