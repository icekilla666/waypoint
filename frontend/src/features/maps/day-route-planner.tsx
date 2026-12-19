'use client';

import { useMutation } from '@tanstack/react-query';
import { LoaderCircle, Route } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getDayRoute, type DayRoute, type MapDay } from './day-maps.api';
import type { TravelMode } from './routes.api';
import { RouteSummary } from './route-summary';
import { matchesDayRoute } from './map-points';

export function DayRoutePlanner({
  day,
  onRoute,
  onReload,
}: {
  day: MapDay;
  onRoute: (route: DayRoute | undefined) => void;
  onReload: () => void;
}) {
  const [mode, setMode] = useState<TravelMode>('walk');
  const routing = useMutation({
    mutationFn: getDayRoute,
    retry: false,
    onSuccess: onRoute,
  });
  useTripAuthError(routing.error);
  const count = day.activities.filter((activity) => activity.place).length;
  const result =
    !routing.isPending &&
    !routing.isError &&
    routing.data &&
    matchesDayRoute(day, routing.data) &&
    routing.data.mode === mode
      ? routing.data
      : undefined;
  return (
    <section
      aria-labelledby="day-route-heading"
      className="rounded-2xl border border-border bg-card p-5"
    >
      <h2 id="day-route-heading" className="font-display text-2xl">
        Маршрут дня
      </h2>
      <p className="mt-3 text-xs leading-6 text-muted-foreground">
        Между местами мероприятий в порядке плана
      </p>
      {count < 2 ? (
        <p className="mt-4 text-xs leading-6 text-muted-foreground">
          Добавьте в этот день хотя бы два места с координатами
        </p>
      ) : count > 20 ? (
        <p
          role="status"
          className="mt-4 text-xs leading-6 text-muted-foreground"
        >
          В одном дневном маршруте можно соединить до 20 мест — перенесите часть
          посещений на другой день
        </p>
      ) : (
        <>
          <label
            htmlFor="day-travel-mode"
            className="mt-5 block text-xs font-semibold"
          >
            Способ передвижения
          </label>
          <select
            id="day-travel-mode"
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
            <option value="walk">Пешком</option>
            <option value="bicycle">На велосипеде</option>
            <option value="drive">На машине</option>
          </select>
          <Button
            className="mt-4 w-full"
            disabled={routing.isPending}
            onClick={() => {
              onRoute(undefined);
              routing.mutate({
                tripId: day.tripId,
                date: day.date,
                updatedAt: day.updatedAt,
                mode,
              });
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
            <div className="mt-4">
              <p role="alert" className="text-xs leading-6 text-destructive">
                {routing.error.message}
              </p>
              <Button variant="ghost" className="mt-2" onClick={onReload}>
                Обновить план дня
              </Button>
            </div>
          )}
          {result && (
            <RouteSummary
              distanceMeters={result.distanceMeters}
              durationSeconds={result.durationSeconds}
              legs={result.legs.map((leg) => ({
                ...leg,
                id: `${leg.fromActivityId}-${leg.toActivityId}`,
                from:
                  day.activities.find(
                    (activity) => activity.id === leg.fromActivityId,
                  )?.title ?? '',
                to:
                  day.activities.find(
                    (activity) => activity.id === leg.toActivityId,
                  )?.title ?? '',
              }))}
            />
          )}
        </>
      )}
      {count < day.activities.length && (
        <p className="mt-5 border-t border-border pt-4 text-[11px] leading-6 text-muted-foreground">
          Мероприятий без координат · {day.activities.length - count} — они
          остаются в плане и не участвуют в расчёте маршрута
        </p>
      )}
    </section>
  );
}
