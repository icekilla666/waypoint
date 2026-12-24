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
import type { MapPoint } from './map-points';
import type { TripRoute } from './routes.api';

maplibre.setWorkerUrl(
  new URL(
    'maplibre-gl/dist/maplibre-gl-worker.mjs',
    import.meta.url,
  ).toString(),
);
maplibre.setMaxParallelImageRequests(4);

export type MapFocus = { id: string | null; revision: number };

function pointBounds(points: MapPoint[]): maplibre.LngLatBoundsLike {
  return [
    [
      Math.min(...points.map((point) => point.longitude)),
      Math.min(...points.map((point) => point.latitude)),
    ],
    [
      Math.max(...points.map((point) => point.longitude)),
      Math.max(...points.map((point) => point.latitude)),
    ],
  ];
}

function routeBounds(
  route: Pick<TripRoute, 'geometry'>,
): maplibre.LngLatBoundsLike {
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
  points,
  focus,
  route,
  overviewZoom = 10,
}: {
  points: MapPoint[];
  focus: MapFocus;
  route?: Pick<TripRoute, 'geometry'>;
  overviewZoom?: number;
}) {
  const { current: map } = useMap();
  useEffect(() => {
    if (!map) return;
    const point = points.find((point) => point.id === focus.id);
    if (point) {
      map.jumpTo({
        center: [point.longitude, point.latitude],
        zoom: Math.max(overviewZoom + 1, 11, map.getZoom()),
      });
    } else {
      map.fitBounds(route ? routeBounds(route) : pointBounds(points), {
        padding: 32,
        maxZoom: overviewZoom,
        duration: 0,
      });
    }
  }, [map, points, focus, route, overviewZoom]);
  useEffect(() => {
    if (!map) return;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export function TripMap({
  tripId,
  placeId,
  className,
  points,
  focus,
  onSelect,
  route,
  overviewZoom = 10,
}: {
  tripId?: string;
  placeId?: string;
  className?: string;
  points: MapPoint[];
  focus: MapFocus;
  onSelect: (id: string) => void;
  route?: Pick<TripRoute, 'geometry'>;
  overviewZoom?: number;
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
            `${window.location.origin}${placeId ? `/api/places/${encodeURIComponent(placeId)}/tiles` : `/api/trips/${encodeURIComponent(tripId ?? '')}/map/tiles`}/{z}/{x}/{y}`,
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
    [tripId, placeId],
  );
  const selectedPoint = points.find((point) => point.id === focus.id);
  if (!points.length) return null;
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
        aria-label="Карта выбранных мест"
        className={`relative isolate overflow-hidden rounded-2xl border border-border bg-secondary ${className ?? 'h-[clamp(17rem,52svh,32rem)] lg:h-[40rem]'}`}
      >
        <Map
          key={mapRevision}
          mapLib={maplibre}
          mapStyle={style}
          initialViewState={{
            bounds: pointBounds(points),
            fitBoundsOptions: { padding: 32, maxZoom: overviewZoom },
          }}
          minZoom={1}
          maxZoom={19}
          maxBounds={[-180, -85.05, 180, 85.05]}
          renderWorldCopies={false}
          scrollZoom={false}
          cooperativeGestures
          dragRotate={false}
          touchPitch={false}
          attributionControl={false}
          locale={{
            'CooperativeGesturesHandler.MobileHelpText':
              'Передвигайте карту двумя пальцами',
            'Map.Title': 'Карта путешествия',
            'NavigationControl.ZoomIn': 'Приблизить',
            'NavigationControl.ZoomOut': 'Отдалить',
            'AttributionControl.ToggleAttribution': 'Источники карты',
            'Popup.Close': 'Закрыть',
          }}
          onError={() => setMapError(true)}
        >
          <NavigationControl position="top-left" showCompass={false} />
          <AttributionControl compact />
          <Viewport
            points={points}
            focus={focus}
            route={route}
            overviewZoom={overviewZoom}
          />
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
          {points.map((point, index) => (
            <Marker
              key={point.id}
              longitude={point.longitude}
              latitude={point.latitude}
              anchor="center"
            >
              <button
                type="button"
                className="waypoint-point-marker"
                aria-label={`${point.number ?? index + 1} ${point.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(point.id);
                }}
              >
                {point.number ?? index + 1}
              </button>
            </Marker>
          ))}
          {selectedPoint && dismissedRevision !== focus.revision && (
            <Popup
              longitude={selectedPoint.longitude}
              latitude={selectedPoint.latitude}
              anchor="bottom"
              offset={20}
              focusAfterOpen={false}
              closeOnClick={false}
              onClose={() => setDismissedRevision(focus.revision)}
            >
              <p className="pr-3 font-bold wrap-anywhere">
                {selectedPoint.name}
              </p>
              <p className="text-xs wrap-anywhere">{selectedPoint.label}</p>
            </Popup>
          )}
        </Map>
      </div>
    </div>
  );
}
