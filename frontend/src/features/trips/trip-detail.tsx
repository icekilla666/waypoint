'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarDays,
  LoaderCircle,
  MapPin,
  Pencil,
  Wallet,
  Users,
  Map,
  Compass,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  formatTripBudget,
  formatTripDate,
  formatTripDuration,
} from './trip.format';
import { getTrip, TripError, tripKeys } from './trips.api';
import { useTripAuthError } from './use-trip-auth-error';
import { DeleteTrip } from './delete-trip';
import { canEditTrip, tripRoleLabels } from './trip-role';

export function TripDetail({ id }: { id: string }) {
  const query = useQuery({
    queryKey: tripKeys.detail(id),
    queryFn: ({ signal }) => getTrip(id, signal),
    retry: false,
  });
  useTripAuthError(query.error);
  if (query.isPending)
    return (
      <p
        role="status"
        className="mx-auto flex max-w-5xl items-center gap-2 px-6 py-12 text-sm text-muted-foreground"
      >
        <LoaderCircle
          className="size-4 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        Загружаем путешествие
      </p>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-3xl">
          {query.error instanceof TripError && query.error.status === 404
            ? 'Путешествие не найдено'
            : 'Не удалось открыть путешествие'}
        </h1>
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <Button asChild className="mt-6">
          <Link href="/trips">
            <ArrowLeft aria-hidden="true" />
            Мои путешествия
          </Link>
        </Button>
      </section>
    );
  const trip = query.data;
  return (
    <section
      className="mx-auto max-w-5xl px-6 py-12 sm:py-18"
      aria-labelledby="trip-title"
    >
      <Link
        href="/trips"
        className="mb-7 inline-flex items-center gap-2 rounded text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Мои путешествия
      </Link>
      <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
        Ваш следующий маршрут
      </p>
      <h1
        id="trip-title"
        className="break-words font-display text-4xl tracking-tight sm:text-5xl"
      >
        {trip.title}
      </h1>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild variant="ghost">
          <Link href={`/trips/${id}/places`}>
            <Compass aria-hidden="true" />
            Что посмотреть
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/trips/${id}/map`}>
            <Map aria-hidden="true" />
            Карта
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/trips/${id}/sharing`}>
            <Users aria-hidden="true" />
            Участники
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href={`/trips/${trip.id}/expenses`}>
            <Wallet aria-hidden="true" />
            Расходы
          </Link>
        </Button>
        <Button asChild>
          <Link href={`/trips/${trip.id}/plan`}>
            <CalendarDays aria-hidden="true" />
            План по дням
          </Link>
        </Button>
        {canEditTrip(trip.role) && (
          <Button asChild variant="ghost">
            <Link href={`/trips/${trip.id}/edit`}>
              <Pencil aria-hidden="true" />
              Редактировать
            </Link>
          </Button>
        )}
        {trip.role === 'OWNER' && (
          <DeleteTrip trip={trip} onReload={() => void query.refetch()} />
        )}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Ваша роль · {tripRoleLabels[trip.role]}
        {trip.role === 'VIEWER' && ' · только просмотр'}
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6">
          <CalendarDays
            className="mb-4 size-5 text-primary"
            aria-hidden="true"
          />
          <h2 className="text-xs text-muted-foreground">Даты путешествия</h2>
          <p className="mt-2 text-sm leading-7">
            {formatTripDate(trip.startDate)} — {formatTripDate(trip.endDate)}
          </p>
          <p className="mt-2 text-xs font-semibold text-primary">
            {formatTripDuration(trip.startDate, trip.endDate)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6">
          <Wallet className="mb-4 size-5 text-primary" aria-hidden="true" />
          <h2 className="text-xs text-muted-foreground">Общий бюджет</h2>
          <p className="mt-2 break-words text-2xl font-bold">
            {formatTripBudget(trip.budget, trip.currency)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Валюта путешествия · {trip.currency}
          </p>
        </div>
      </div>
      <section
        className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8"
        aria-labelledby="trip-cities"
      >
        <h2 id="trip-cities" className="font-display text-2xl">
          Города по пути
        </h2>
        <ol className="mt-6 divide-y divide-border">
          {trip.cities.map((city, index) => (
            <li
              key={city.id}
              className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="break-words text-sm font-bold">{city.name}</h3>
                <p className="mt-1 break-words text-xs text-muted-foreground">
                  {[city.region, city.country].filter(Boolean).join(', ') ||
                    'Страна не указана'}
                </p>
              </div>
              <MapPin
                className="ml-auto mt-2 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
            </li>
          ))}
        </ol>
        <p className="mt-6 border-t border-border pt-4 text-[10px] leading-5 text-muted-foreground">
          Данные городов ·{' '}
          <a
            href="https://www.geoapify.com/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Geoapify
          </a>{' '}
          и{' '}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            © OpenStreetMap contributors
          </a>
        </p>
      </section>
    </section>
  );
}
