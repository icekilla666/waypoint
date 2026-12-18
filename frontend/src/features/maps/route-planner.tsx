'use client';

import { useMutation } from '@tanstack/react-query';
import { LoaderCircle, Route } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { Trip } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { formatDistance, formatDuration } from './route-format';
import { getRoute, type TravelMode, type TripRoute } from './routes.api';

export function RoutePlanner({
  trip,
  onRoute,
}: {
  trip: Trip;
  onRoute: (route: TripRoute | undefined) => void;
}) {
  const [mode, setMode] = useState<TravelMode>('drive');
  const routing = useMutation({ mutationFn: getRoute, onSuccess: onRoute });
  useTripAuthError(routing.error);
  const result =
    !routing.isPending &&
    !routing.isError &&
    routing.data?.tripId === trip.id &&
    routing.data?.updatedAt === trip.updatedAt &&
    routing.data.mode === mode
      ? routing.data
      : undefined;
  return (
    <section
      aria-labelledby="route-heading"
      className="min-w-0 rounded-2xl border border-border bg-card p-5"
    >
      <h2 id="route-heading" className="font-display text-2xl">
        Маршрут
      </h2>
      <p className="mt-3 text-xs leading-6 text-muted-foreground">
        Между центрами городов в порядке посещения
      </p>
      {trip.cities.length < 2 ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Добавьте хотя бы два города для построения маршрута
        </p>
      ) : (
        <>
          <label
            htmlFor="travel-mode"
            className="mt-5 block text-xs font-semibold"
          >
            Способ передвижения
          </label>
          <select
            id="travel-mode"
            value={mode}
            disabled={routing.isPending}
            className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            onChange={(event) => {
              const selected = event.target.value;
              if (
                selected !== 'drive' &&
                selected !== 'walk' &&
                selected !== 'bicycle'
              )
                return;
              setMode(selected);
              routing.reset();
              onRoute(undefined);
            }}
          >
            <option value="drive">На машине</option>
            <option value="walk">Пешком</option>
            <option value="bicycle">На велосипеде</option>
          </select>
          <Button
            className="mt-4 w-full"
            disabled={routing.isPending}
            onClick={() => {
              onRoute(undefined);
              routing.mutate({ id: trip.id, updatedAt: trip.updatedAt, mode });
            }}
          >
            {routing.isPending ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Route aria-hidden="true" />
            )}
            {routing.isPending
              ? 'Строим маршрут'
              : result
                ? 'Перестроить маршрут'
                : 'Построить маршрут'}
          </Button>
          {routing.isPending && (
            <p
              role="status"
              className="mt-3 text-xs leading-6 text-muted-foreground"
            >
              Рассчитываем расстояние и время в пути
            </p>
          )}
          {routing.isError && (
            <p role="alert" className="mt-4 text-xs leading-6 text-destructive">
              {routing.error.message}
            </p>
          )}
          {result && (
            <div
              aria-live="polite"
              className="mt-5 border-t border-border pt-5"
            >
              <dl className="space-y-3">
                <div>
                  <dt className="text-[11px] text-muted-foreground">
                    Расстояние
                  </dt>
                  <dd className="mt-1 text-xl font-bold text-primary">
                    {formatDistance(result.distanceMeters)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">
                    Время в пути
                  </dt>
                  <dd className="mt-1 text-xl font-bold text-primary">
                    {formatDuration(result.durationSeconds)}
                  </dd>
                </div>
              </dl>
              <ol className="mt-5 space-y-4 border-t border-border pt-4">
                {result.legs.map((leg, index) => (
                  <li key={`${leg.fromCityId}-${leg.toCityId}`}>
                    <p className="break-words text-xs font-semibold">
                      {trip.cities[index]?.name} →{' '}
                      {trip.cities[index + 1]?.name}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {formatDistance(leg.distanceMeters)} ·{' '}
                      {formatDuration(leg.durationSeconds)}
                    </p>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-[11px] leading-5 text-muted-foreground">
                Время в пути — оценка Geoapify без учёта ваших остановок
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
