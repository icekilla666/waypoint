'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { selectedDate } from '@/features/trips/trip-dates';
import { TripError, tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getItinerary } from './itinerary.api';
import { ItineraryBoard } from './itinerary-board';

export function ItineraryView({
  id,
  initialDate,
}: {
  id: string;
  initialDate?: string;
}) {
  const query = useQuery({
    queryKey: tripKeys.itinerary(id),
    queryFn: ({ signal }) => getItinerary(id, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useTripAuthError(query.error);
  if (query.isPending || query.isFetching)
    return (
      <p
        role="status"
        className="mx-auto flex max-w-7xl items-center gap-2 px-6 py-12 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        Загружаем план
      </p>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-7xl px-6 py-12">
        <h1 className="font-display text-3xl">
          {query.error instanceof TripError && query.error.status === 404
            ? 'Путешествие не найдено'
            : 'Не удалось открыть план'}
        </h1>
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <Button asChild className="mt-6">
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </section>
    );
  const date = selectedDate(
    query.data.startDate,
    query.data.endDate,
    initialDate ?? query.data.startDate,
  );
  return (
    <section className="mx-auto max-w-7xl px-6 py-12 sm:py-18">
      <Link
        href={initialDate ? `/trips/${id}?date=${date}` : `/trips/${id}`}
        className="mb-7 inline-flex items-center gap-2 rounded text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />К путешествию
      </Link>
      <p className="mb-3 break-words text-xs font-semibold text-primary">
        {query.data.title}
      </p>
      <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
        План по дням
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
        Соберите свой маршрут из прогулок, встреч и мест, которые хочется
        увидеть
      </p>
      <Button asChild variant="ghost" className="mt-4">
        <Link href={`/trips/${id}/places`}>Найти достопримечательности</Link>
      </Button>
      <ItineraryBoard
        key={date}
        initialDate={date}
        trip={query.data}
        onReload={() => void query.refetch()}
      />
    </section>
  );
}
