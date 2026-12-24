'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Expand,
  LoaderCircle,
  MapPin,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { selectedDate } from '@/features/trips/trip-dates';
import { canEditTrip } from '@/features/trips/trip-role';
import { getTrip, TripError, tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import type { MapFocus } from './trip-map';
import { RoutePlanner } from './route-planner';
import type { TripRoute } from './routes.api';
import { DayMapView } from './day-map-view';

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

export function TripMapView({
  id,
  initialDate,
}: {
  id: string;
  initialDate?: string;
}) {
  const [view, setView] = useState<'cities' | 'day'>(
    initialDate ? 'day' : 'cities',
  );
  const [currentDate, setCurrentDate] = useState(initialDate);
  const [focus, setFocus] = useState<MapFocus>({ id: null, revision: 0 });
  const [route, setRoute] = useState<TripRoute>();
  const query = useQuery({
    queryKey: tripKeys.detail(id),
    queryFn: ({ signal }) => getTrip(id, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useTripAuthError(query.error);
  if (query.isPending)
    return (
      <p
        role="status"
        className="mx-auto flex max-w-7xl items-center gap-2 px-6 py-12 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        Загружаем путешествие
      </p>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-7xl px-6 py-12">
        <h1 className="font-display text-3xl">
          {query.error instanceof TripError && query.error.status === 404
            ? 'Путешествие не найдено'
            : 'Не удалось открыть карту'}
        </h1>
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <Button asChild className="mt-6">
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </section>
    );
  const trip = query.data;
  const date = selectedDate(
    trip.startDate,
    trip.endDate,
    currentDate ?? trip.startDate,
  );
  function showDay(next: string) {
    setCurrentDate(next);
    setView('day');
    window.history.replaceState(null, '', '?date=' + next);
  }
  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-12">
      <Link
        href={
          currentDate || view === 'day'
            ? `/trips/${id}?date=${date}`
            : `/trips/${id}`
        }
        className="mb-3 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />К путешествию
      </Link>
      <p className="mb-3 break-words text-xs font-semibold text-primary">
        {trip.title}
      </p>
      <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
        Карта путешествия
      </h1>
      <div
        role="group"
        aria-label="Режим карты"
        className="mt-5 grid grid-cols-2 gap-2 sm:flex"
      >
        <Button
          variant={view === 'cities' ? 'default' : 'ghost'}
          aria-pressed={view === 'cities'}
          onClick={() => {
            setView('cities');
            window.history.replaceState(null, '', window.location.pathname);
          }}
        >
          Города
        </Button>
        <Button
          variant={view === 'day' ? 'default' : 'ghost'}
          aria-pressed={view === 'day'}
          onClick={() => showDay(date)}
        >
          План по дням
        </Button>
      </div>
      {view === 'day' ? (
        <DayMapView
          trip={trip}
          date={date}
          onDateChange={showDay}
          onReloadTrip={() => void query.refetch()}
        />
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              aria-label="Показать все города"
              className="px-3"
              onClick={() =>
                setFocus((current) => ({
                  id: null,
                  revision: current.revision + 1,
                }))
              }
            >
              <Expand aria-hidden="true" />
              Все города
            </Button>
            <Button
              variant="ghost"
              aria-label="Обновить"
              className="px-3"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={
                  query.isFetching
                    ? 'animate-spin motion-reduce:animate-none'
                    : ''
                }
              />
              <span className="hidden sm:inline">Обновить</span>
            </Button>
            {canEditTrip(trip.role) && (
              <Button asChild variant="ghost" className="px-3">
                <Link href={`/trips/${id}/edit`} aria-label="Изменить города">
                  <Pencil aria-hidden="true" />
                  <span className="hidden sm:inline">Изменить города</span>
                </Link>
              </Button>
            )}
          </div>
          {trip.cities.length ? (
            <div className="mt-3 grid grid-cols-1 items-start gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
              <div id="cities-map" className="min-w-0 scroll-mt-4">
                <TripMap
                  tripId={id}
                  points={trip.cities.map((city, index) => ({
                    ...city,
                    number: index + 1,
                    label: [city.region, city.country]
                      .filter(Boolean)
                      .join(', '),
                  }))}
                  focus={focus}
                  route={
                    route?.tripId === trip.id &&
                    route.updatedAt === trip.updatedAt
                      ? route
                      : undefined
                  }
                  onSelect={(cityId) =>
                    setFocus((current) => ({
                      id: cityId,
                      revision: current.revision + 1,
                    }))
                  }
                />
              </div>
              <div className="min-w-0 space-y-5">
                <RoutePlanner
                  trip={trip}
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
                  aria-labelledby="map-cities-heading"
                  className="min-w-0 rounded-2xl border border-border bg-card p-5"
                >
                  <h2 id="map-cities-heading" className="font-display text-2xl">
                    Города по пути
                  </h2>
                  <ol className="mt-5 space-y-2">
                    {trip.cities.map((city, index) => (
                      <li key={city.id}>
                        <Button
                          variant="ghost"
                          className={`h-auto w-full justify-start gap-3 whitespace-normal px-3 py-3 text-left ${focus.id === city.id ? 'bg-secondary' : ''}`}
                          aria-label={`Показать ${city.name} на карте`}
                          onClick={() => {
                            document
                              .getElementById('cities-map')
                              ?.scrollIntoView({ block: 'nearest' });
                            setFocus((current) => ({
                              id: city.id,
                              revision: current.revision + 1,
                            }));
                          }}
                        >
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                            {index + 1}
                          </span>
                          <span className="min-w-0">
                            <span className="block break-words text-sm font-bold">
                              {city.name}
                            </span>
                            <span className="mt-1 block break-words text-[11px] font-normal leading-5 text-muted-foreground">
                              {[city.region, city.country]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-5 flex items-start gap-2 border-t border-border pt-4 text-[11px] leading-5 text-muted-foreground">
                    <MapPin
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Порядок городов соответствует плану
                  </p>
                </section>
              </div>
            </div>
          ) : (
            <p className="mt-8 rounded-xl border border-dashed border-border p-8 text-sm text-muted-foreground">
              В путешествии пока нет городов для отображения на карте
            </p>
          )}
        </>
      )}
    </section>
  );
}
