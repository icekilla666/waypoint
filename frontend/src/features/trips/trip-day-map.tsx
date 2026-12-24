import { useQuery } from '@tanstack/react-query';
import { ArrowUp, Expand, Route } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { getDayRoute } from '@/features/maps/day-maps.api';
import { dayMapPoints, matchesDayRoute } from '@/features/maps/map-points';
import { formatDistance, formatDuration } from '@/features/maps/route-format';
import type { TravelMode } from '@/features/maps/routes.api';
import type { MapFocus } from '@/features/maps/trip-map';
import type { TripOverview, OverviewActivity } from './overview.api';
import { TripError } from './trips.api';
import { useTripAuthError } from './use-trip-auth-error';

const TripMap = dynamic(
  () => import('@/features/maps/trip-map').then((module) => module.TripMap),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Загружаем карту"
        className="h-80 rounded-2xl bg-secondary motion-safe:animate-pulse"
      />
    ),
  },
);

export function TripDayMap({
  trip,
  date,
  activities,
  focus,
  onSelect,
  onReload,
}: {
  trip: TripOverview;
  date: string;
  activities: OverviewActivity[];
  focus: MapFocus;
  onSelect: (id: string | null) => void;
  onReload: () => void;
}) {
  const [mode, setMode] = useState<TravelMode>('walk');
  const points = useMemo(() => dayMapPoints(activities), [activities]);
  const cities = useMemo(
    () =>
      trip.cities.map((city) => ({
        ...city,
        label: [city.region, city.country].filter(Boolean).join(', '),
      })),
    [trip.cities],
  );
  const day = { tripId: trip.id, date, updatedAt: trip.updatedAt };
  const query = useQuery({
    queryKey: ['trips', 'day-route', trip.id, date, trip.updatedAt, mode],
    queryFn: () => getDayRoute({ ...day, mode }),
    enabled: false,
    retry: false,
  });
  useTripAuthError(query.error);
  const route =
    query.isSuccess && matchesDayRoute({ ...day, activities }, query.data)
      ? query.data
      : undefined;
  const hasPlaces = points.length > 0;
  const href =
    '/trips/' + trip.id + '/map' + (hasPlaces ? '?date=' + date : '');
  return (
    <div id="trip-day-map" tabIndex={-1} className="min-w-0 scroll-mt-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-bold">
          {hasPlaces ? 'Карта дня' : 'Города поездки'}
        </h3>
        <a
          href="#day-plan"
          className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-primary md:hidden"
        >
          <ArrowUp className="size-4" aria-hidden="true" />К плану
        </a>
        <Link
          aria-label="Открыть полную карту"
          href={href}
          prefetch={false}
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary/60 text-primary hover:bg-secondary"
        >
          <Expand className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <TripMap
        tripId={trip.id}
        points={hasPlaces ? points : cities}
        focus={focus}
        onSelect={onSelect}
        overviewZoom={hasPlaces ? 15 : 10}
        route={route}
        className="h-[clamp(16rem,46svh,23rem)] md:h-[23rem]"
      />
      {points.length > 20 ? (
        <p
          role="status"
          className="mt-3 text-xs leading-5 text-muted-foreground"
        >
          В плане {points.length} мест с координатами, в маршруте доступно до 20
        </p>
      ) : (
        points.length >= 2 && (
          <div className="mt-3">
            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-[minmax(0,1fr)_auto] md:grid-cols-1 min-[1100px]:grid-cols-[minmax(0,1fr)_auto]">
              <select
                aria-label="Способ передвижения"
                value={mode}
                disabled={query.isFetching}
                className="h-11 w-full min-w-0 rounded-xl bg-background px-2 text-base md:text-sm font-semibold focus-visible:outline-ring"
                onChange={(event) => {
                  const next = event.target.value;
                  if (
                    next === 'walk' ||
                    next === 'drive' ||
                    next === 'bicycle'
                  ) {
                    setMode(next);
                    onSelect(null);
                  }
                }}
              >
                <option value="walk">Пешком</option>
                <option value="bicycle">На велосипеде</option>
                <option value="drive">На машине</option>
              </select>
              <Button
                className="h-11 px-4"
                disabled={query.isFetching}
                onClick={() => {
                  onSelect(null);
                  void query.refetch();
                }}
              >
                <Route aria-hidden="true" />
                {query.isFetching
                  ? 'Строим…'
                  : route
                    ? 'Обновить'
                    : 'Построить'}
              </Button>
            </div>
            {query.error ? (
              <div className="mt-2 text-xs">
                <p role="alert" className="leading-5 text-destructive">
                  {query.error.message}
                </p>
                {query.error instanceof TripError &&
                  query.error.status === 409 && (
                    <Button variant="ghost" onClick={onReload}>
                      Обновить план
                    </Button>
                  )}
              </div>
            ) : (
              route && (
                <p
                  role="status"
                  className="mt-3 text-sm font-bold text-primary"
                >
                  {formatDistance(route.distanceMeters)} ·{' '}
                  {formatDuration(route.durationSeconds)} без остановок
                </p>
              )
            )}
          </div>
        )
      )}
    </div>
  );
}
