'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { MapDataCredits } from '@/components/map-data-credits';
import { Button } from '@/components/ui/button';
import { ImageCredit } from '@/features/places/place-credits';
import { getOverview } from './overview.api';
import { selectedDate } from './trip-dates';
import { TripDay } from './trip-day';
import { TripHeader } from './trip-header';
import { TripSidebar } from './trip-sidebar';
import { TripError, tripKeys } from './trips.api';
import { useToday } from './use-today';
import { useTripAuthError } from './use-trip-auth-error';

export function TripDetail({ id }: { id: string }) {
  const today = useToday();
  const search = useSearchParams();
  const query = useQuery({
    queryKey: tripKeys.overview(id),
    queryFn: ({ signal }) => getOverview(id, signal),
    staleTime: 0,
    retry: false,
  });
  useTripAuthError(query.error);
  const reload = () => void query.refetch();
  if (query.isPending)
    return (
      <div
        role="status"
        aria-label="Загружаем путешествие"
        className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8"
      >
        <div className="h-72 rounded-3xl bg-secondary motion-safe:animate-pulse" />
      </div>
    );
  if (query.isError) {
    const missing =
      query.error instanceof TripError && query.error.status === 404;
    return (
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-3xl" role="alert">
          {missing
            ? 'Путешествие не найдено'
            : 'Не удалось открыть путешествие'}
        </h1>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/trips">
              <ArrowLeft aria-hidden="true" />
              Мои путешествия
            </Link>
          </Button>
          {!missing && (
            <Button variant="ghost" onClick={reload}>
              Повторить
            </Button>
          )}
        </div>
      </section>
    );
  }
  const trip = query.data;
  const date = selectedDate(
    trip.startDate,
    trip.endDate,
    search.get('date') ?? today,
  );
  const activities = trip.activities.filter(
    (activity) => activity.date === date,
  );
  function selectDay(next: string) {
    const params = new URLSearchParams(search);
    params.set('date', next);
    window.history.replaceState(null, '', '?' + params);
  }
  const images = new Map<
    string,
    { label: string; image: NonNullable<typeof trip.image> }
  >();
  if (trip.image)
    images.set(trip.image.url, { label: trip.title, image: trip.image });
  for (const { place } of activities) {
    if (place?.image)
      images.set(place.image.url, { label: place.name, image: place.image });
  }
  return (
    <section
      className="mx-auto max-w-[1440px] px-4 pt-5 pb-12 sm:px-8"
      aria-labelledby="trip-title"
    >
      <TripHeader trip={trip} date={date} today={today} onReload={reload} />
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <TripDay
          onReload={reload}
          trip={trip}
          date={date}
          activities={activities}
          selectDay={selectDay}
        />
        <TripSidebar trip={trip} />
      </div>
      <MapDataCredits>
        {Array.from(images.values()).map(({ image, label }) => (
          <ImageCredit key={image.url} image={image} label={label} />
        ))}
      </MapDataCredits>
    </section>
  );
}
