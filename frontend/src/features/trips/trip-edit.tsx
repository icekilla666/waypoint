'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { getTrip, TripError, tripKeys } from './trips.api';
import { TripForm } from './trip-form';
import { canEditTrip } from './trip-role';
import { useTripAuthError } from './use-trip-auth-error';

export function TripEdit({ id }: { id: string }) {
  const query = useQuery({
    queryKey: tripKeys.detail(id),
    queryFn: ({ signal }) => getTrip(id, signal),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useTripAuthError(query.error);
  if (query.isPending || query.isFetching)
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
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </section>
    );
  const trip = query.data;
  if (!canEditTrip(trip.role))
    return (
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-3xl">
          Путешествие доступно только для просмотра
        </h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          Для изменения планов владелец должен назначить вам роль Editor
        </p>
        <Button asChild className="mt-6">
          <Link href={`/trips/${id}`}>К путешествию</Link>
        </Button>
      </section>
    );
  return (
    <section className="mx-auto max-w-5xl px-6 py-12 sm:py-18">
      <Link
        href={`/trips/${id}`}
        className="mb-7 inline-flex items-center gap-2 rounded text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />К путешествию
      </Link>
      <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
        Планы могут меняться
      </p>
      <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
        Редактировать путешествие
      </h1>
      <div className="mt-9 max-w-2xl rounded-2xl border border-border bg-card p-5 sm:p-8">
        <TripForm
          key={trip.updatedAt}
          trip={trip}
          onReload={() => void query.refetch()}
        />
      </div>
    </section>
  );
}
