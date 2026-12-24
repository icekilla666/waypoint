'use client';

import { useQuery } from '@tanstack/react-query';
import { Expand, MapPin, RefreshCw } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Trip } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getMapDay, mapDayKey, type DayRoute } from './day-maps.api';
import { DayRoutePlanner } from './day-route-planner';
import { dayMapPoints, matchesDayRoute } from './map-points';
import type { MapFocus } from './trip-map';

const TripMap = dynamic(
  () => import('./trip-map').then((module) => module.TripMap),
  {
    ssr: false,
    loading: () => (
      <p
        role="status"
        className="flex h-[26rem] items-center justify-center rounded-2xl border border-border bg-secondary/30 text-sm text-muted-foreground"
      >
        Загружаем карту
      </p>
    ),
  },
);

export function DayMapView({
  trip,
  date,
  onDateChange,
  onReloadTrip,
}: {
  trip: Trip;
  date: string;
  onDateChange: (value: string) => void;
  onReloadTrip: () => void;
}) {
  const [focus, setFocus] = useState<MapFocus>({ id: null, revision: 0 });
  const [route, setRoute] = useState<DayRoute>();
  const query = useQuery({
    queryKey: mapDayKey(trip.id, date),
    queryFn: ({ signal }) => getMapDay(trip.id, date, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const points = useMemo(
    () => dayMapPoints(query.data?.activities ?? []),
    [query.data?.activities],
  );
  useTripAuthError(query.error);
  function reload() {
    setRoute(undefined);
    void query.refetch();
    onReloadTrip();
  }
  return (
    <div className="mt-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <div className="min-w-0 space-y-2">
          <label htmlFor="map-day-date" className="text-xs font-semibold">
            День путешествия
          </label>
          <Input
            id="map-day-date"
            type="date"
            min={query.data?.startDate ?? trip.startDate}
            max={query.data?.endDate ?? trip.endDate}
            value={date}
            onChange={(event) => {
              const value = event.target.value;
              if (value >= trip.startDate && value <= trip.endDate) {
                onDateChange(value);
                setRoute(undefined);
                setFocus((current) => ({
                  id: null,
                  revision: current.revision + 1,
                }));
              }
            }}
          />
        </div>
        <Button
          variant="ghost"
          onClick={() =>
            setFocus((current) => ({
              id: null,
              revision: current.revision + 1,
            }))
          }
          className="px-3"
          aria-label="Показать все места"
          disabled={!points.length}
        >
          <Expand aria-hidden="true" />
          <span className="hidden sm:inline">Все места</span>
        </Button>
        <Button
          variant="ghost"
          className="px-3"
          aria-label="Обновить"
          disabled={query.isFetching}
          onClick={reload}
        >
          <RefreshCw
            aria-hidden="true"
            className={
              query.isFetching ? 'animate-spin motion-reduce:animate-none' : ''
            }
          />
          <span className="hidden sm:inline">Обновить</span>
        </Button>
        <Button
          asChild
          variant="ghost"
          className="col-span-3 bg-secondary/60 text-primary sm:bg-transparent"
        >
          <Link href={`/trips/${trip.id}/plan?date=${date}`}>
            Открыть план дня
          </Link>
        </Button>
      </div>
      {query.isPending && (
        <p role="status" className="mt-8 text-sm text-muted-foreground">
          Загружаем мероприятия дня
        </p>
      )}
      {query.isError && (
        <div className="mt-7 rounded-xl bg-destructive/5 p-5">
          <p role="alert" className="text-sm leading-7 text-destructive">
            {query.error.message}
          </p>
          <Button variant="ghost" className="mt-3" onClick={reload}>
            Повторить загрузку
          </Button>
        </div>
      )}
      {query.isSuccess && (
        <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:mt-7 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div id="day-places-map" className="min-w-0 scroll-mt-4">
            {points.length ? (
              <TripMap
                tripId={trip.id}
                points={points}
                focus={focus}
                overviewZoom={15}
                route={matchesDayRoute(query.data, route) ? route : undefined}
                onSelect={(id) =>
                  setFocus((current) => ({
                    id,
                    revision: current.revision + 1,
                  }))
                }
              />
            ) : (
              <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border px-8 text-center">
                <MapPin aria-hidden="true" className="size-7 text-primary" />
                <p className="max-w-sm text-sm leading-7 text-muted-foreground">
                  В этот день пока нет мест с координатами — добавьте их из
                  раздела «Что посмотреть» или из избранного
                </p>
                <Button asChild variant="ghost">
                  <Link href={`/trips/${trip.id}/places`}>Найти места</Link>
                </Button>
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-5">
            <DayRoutePlanner
              key={date}
              day={query.data}
              onReload={reload}
              onRoute={(next) => {
                setRoute(next);
                if (next)
                  setFocus((current) => ({
                    id: null,
                    revision: current.revision + 1,
                  }));
              }}
            />
            <section
              aria-labelledby="day-activities-heading"
              className="rounded-2xl border border-border bg-card p-5"
            >
              <h2 id="day-activities-heading" className="font-display text-2xl">
                План дня
              </h2>
              {query.data.activities.length ? (
                <ol className="mt-5 space-y-2">
                  {query.data.activities.map((activity, index) => (
                    <li key={activity.id}>
                      <Button
                        variant="ghost"
                        className={`h-auto w-full justify-start gap-3 whitespace-normal px-3 py-3 text-left ${focus.id === activity.id ? 'bg-secondary' : ''}`}
                        disabled={!activity.place}
                        aria-label={`Показать ${activity.title} на карте`}
                        onClick={() => {
                          document
                            .getElementById('day-places-map')
                            ?.scrollIntoView({ block: 'nearest' });
                          setFocus((current) => ({
                            id: activity.id,
                            revision: current.revision + 1,
                          }));
                        }}
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                          {index + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block break-words text-sm font-bold">
                            {activity.title}
                          </span>
                          <span className="mt-1 block break-words text-[11px] font-normal leading-5 text-muted-foreground">
                            {activity.startTime ?? 'Время не указано'} ·{' '}
                            {activity.place?.name ?? 'Координаты не указаны'}
                          </span>
                        </span>
                      </Button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-xs leading-6 text-muted-foreground">
                  В этот день пока нет мероприятий
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
