'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Compass, Plus } from 'lucide-react';
import Link from 'next/link';

import { SourceCredits } from '@/components/source-credits';
import { Button } from '@/components/ui/button';
import { ImageCredit } from '@/features/places/place-credits';
import { TripCard } from './trip-card';
import { tripsHref, type TripFilters } from './trip-filters';
import { listTrips, tripKeys } from './trips.api';
import { useToday } from './use-today';
import { useTripAuthError } from './use-trip-auth-error';

const filters = [
  ['all', 'Все'],
  ['active', 'Сейчас'],
  ['upcoming', 'Предстоящие'],
  ['past', 'Завершённые'],
] as const;

const emptyTitles = {
  all: 'Куда отправимся?',
  active: 'Сейчас нет поездок',
  upcoming: 'Пока нет предстоящих поездок',
  past: 'Завершённых поездок пока нет',
};

function EmptyList({ page, status }: TripFilters) {
  const firstTrip = page === 1 && status === 'all';
  return (
    <div className="rounded-3xl bg-secondary/60 px-5 py-16 text-center">
      <Compass
        aria-hidden="true"
        className="mx-auto mb-4 size-12 text-primary"
        strokeWidth={1.2}
      />
      <h2 className="font-display text-2xl font-bold sm:text-3xl">
        {page > 1 ? 'На этой странице нет поездок' : emptyTitles[status]}
      </h2>
      <Button asChild variant="ghost" className="mt-4 text-primary">
        <Link
          href={firstTrip ? '/cities' : page > 1 ? tripsHref(status) : '/trips'}
        >
          {firstTrip
            ? 'Исследовать направления'
            : page > 1
              ? 'На первую страницу'
              : 'Все путешествия'}
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

export function TripList({ page, status }: TripFilters) {
  const today = useToday();
  const filter = { status, date: today };
  const query = useQuery({
    queryKey: tripKeys.list(page, filter),
    queryFn: ({ signal }) => listTrips(page, signal, filter),
    retry: false,
  });
  useTripAuthError(query.error);
  const items = query.data?.items ?? [];
  const pages = query.data
    ? Math.ceil(query.data.total / query.data.pageSize)
    : 0;
  return (
    <section
      className="mx-auto max-w-[1392px] px-5 py-9 sm:px-8 sm:py-14"
      aria-labelledby="trips-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h1
          id="trips-title"
          className="font-display text-4xl leading-tight font-bold tracking-tight text-primary sm:text-5xl lg:text-6xl"
        >
          Мои путешествия
        </h1>
        <Button asChild className="w-full rounded-2xl sm:w-auto">
          <Link href="/trips/new">
            <Plus aria-hidden="true" />
            Новое путешествие
          </Link>
        </Button>
      </div>
      <nav
        aria-label="Статус путешествия"
        className="my-7 grid grid-cols-2 gap-2 sm:my-9 sm:flex sm:flex-wrap sm:gap-3"
      >
        {filters.map(([value, label]) => (
          <Link
            key={value}
            href={tripsHref(value)}
            scroll={false}
            aria-current={status === value ? 'page' : undefined}
            className={`flex min-h-11 items-center justify-center rounded-full px-2 text-[13px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5 sm:text-sm ${status === value ? 'bg-primary text-white' : 'bg-secondary/65 text-primary hover:bg-secondary'}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {query.isPending ? (
        <div
          role="status"
          aria-label="Загружаем путешествия"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((key) => (
            <div
              key={key}
              className="h-80 rounded-3xl bg-secondary motion-safe:animate-pulse"
            />
          ))}
        </div>
      ) : query.isError ? (
        <div className="py-12 text-center">
          <p role="alert" className="text-sm text-destructive">
            {query.error.message}
          </p>
          <Button
            variant="ghost"
            className="mt-3"
            onClick={() => void query.refetch()}
          >
            Повторить
          </Button>
        </div>
      ) : !items.length ? (
        <EmptyList page={page} status={status} />
      ) : (
        <>
          <div
            className={`grid gap-5 ${items.length === 1 ? '' : items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}
          >
            {items.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                today={today}
                wide={items.length === 1}
              />
            ))}
          </div>
          {pages > 1 && (
            <nav
              aria-label="Страницы путешествий"
              className="mt-8 flex items-center justify-center gap-2 sm:gap-4"
            >
              {page > 1 && (
                <Button asChild variant="ghost" className="px-3">
                  <Link href={tripsHref(status, page - 1)} rel="prev">
                    <ArrowLeft aria-hidden="true" /> Назад
                  </Link>
                </Button>
              )}
              <span className="text-xs text-muted-foreground">
                {page} из {pages}
              </span>
              {page < pages && (
                <Button asChild variant="ghost" className="px-3">
                  <Link href={tripsHref(status, page + 1)} rel="next">
                    Далее <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </nav>
          )}
          <SourceCredits>
            <p>
              Города ·{' '}
              <a
                href="https://www.geoapify.com/"
                target="_blank"
                rel="noreferrer"
              >
                Geoapify
              </a>{' '}
              ·{' '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                © OpenStreetMap contributors
              </a>
            </p>
            {items.map(
              (trip) =>
                trip.image && (
                  <ImageCredit
                    key={trip.id}
                    label={trip.title}
                    image={trip.image}
                  />
                ),
            )}
          </SourceCredits>
        </>
      )}
    </section>
  );
}
