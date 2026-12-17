'use client';

import { tripRoleLabels } from './trip-role';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Compass,
  LoaderCircle,
  MapPin,
  Plus,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { formatTripBudget, formatTripDate } from './trip.format';
import { listTrips, tripKeys } from './trips.api';
import { useTripAuthError } from './use-trip-auth-error';

export function TripList() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: tripKeys.list(page),
    queryFn: ({ signal }) => listTrips(page, signal),
    retry: false,
  });
  useTripAuthError(query.error);
  return (
    <section
      className="mx-auto max-w-5xl px-6 py-12 sm:py-18"
      aria-labelledby="trips-title"
    >
      <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
            Идеи превращаются в планы
          </p>
          <h1
            id="trips-title"
            className="font-display text-4xl tracking-tight sm:text-5xl"
          >
            Мои путешествия
          </h1>
        </div>
        <Button asChild>
          <Link href="/trips/new">
            <Plus aria-hidden="true" />
            Новое путешествие
          </Link>
        </Button>
      </div>
      {query.isPending ? (
        <p
          role="status"
          className="flex items-center gap-2 py-10 text-sm text-muted-foreground"
        >
          <LoaderCircle
            className="size-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          Загружаем путешествия
        </p>
      ) : query.isError ? (
        <div className="rounded-2xl border border-border bg-card p-6">
          <p role="alert" className="text-sm text-destructive">
            {query.error.message}
          </p>
          <Button
            variant="ghost"
            className="mt-4"
            onClick={() => void query.refetch()}
          >
            Попробовать ещё раз
          </Button>
        </div>
      ) : (
        <>
          {query.data.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <Compass
                className="mx-auto mb-5 size-10 text-primary"
                strokeWidth={1.2}
                aria-hidden="true"
              />
              <h2 className="font-display text-2xl">
                Первое путешествие начинается здесь
              </h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-muted-foreground">
                Выберите города, задайте даты и сохраните планы в одном месте
              </p>
              <Button asChild className="mt-7">
                <Link href="/trips/new">
                  Создать путешествие
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {query.data.items.map((trip) => (
                <article
                  key={trip.id}
                  className="flex flex-col rounded-2xl border border-border bg-card p-6"
                >
                  <span className="mb-5 flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
                    <MapPin className="size-4" aria-hidden="true" />
                  </span>
                  <h2 className="break-words text-lg font-bold">
                    <Link
                      href={`/trips/${trip.id}`}
                      className="rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                    >
                      {trip.title}
                    </Link>
                  </h2>
                  <p className="mt-2 break-words text-xs leading-6 text-muted-foreground">
                    {trip.cities.map((city) => city.name).join(' → ')}
                  </p>
                  <p className="mt-2 text-[10px] font-semibold text-primary">
                    {tripRoleLabels[trip.role]}
                  </p>
                  <dl className="mb-6 mt-5 space-y-3 text-xs">
                    <div>
                      <dt className="mb-1 flex items-center gap-2 text-muted-foreground">
                        <CalendarDays className="size-3.5" aria-hidden="true" />
                        Даты
                      </dt>
                      <dd className="leading-6">
                        {formatTripDate(trip.startDate)} —{' '}
                        {formatTripDate(trip.endDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="mb-1 flex items-center gap-2 text-muted-foreground">
                        <Wallet className="size-3.5" aria-hidden="true" />
                        Бюджет
                      </dt>
                      <dd>{formatTripBudget(trip.budget, trip.currency)}</dd>
                    </div>
                  </dl>
                  <Link
                    href={`/trips/${trip.id}`}
                    className="mt-auto inline-flex items-center gap-2 self-start rounded text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    Открыть путешествие
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          )}
          {query.data.total > query.data.pageSize && (
            <nav
              aria-label="Страницы путешествий"
              className="mt-8 flex flex-wrap items-center justify-center gap-4"
            >
              <Button
                variant="ghost"
                disabled={page === 1}
                onClick={() => setPage((value) => value - 1)}
              >
                <ArrowLeft aria-hidden="true" />
                Назад
              </Button>
              <span className="text-xs text-muted-foreground">
                {page} из {Math.ceil(query.data.total / query.data.pageSize)}
              </span>
              <Button
                variant="ghost"
                disabled={page * query.data.pageSize >= query.data.total}
                onClick={() => setPage((value) => value + 1)}
              >
                Далее
                <ArrowRight aria-hidden="true" />
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
