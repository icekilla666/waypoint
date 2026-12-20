'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, LoaderCircle, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getTrip, tripKeys, type Trip } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { placeCategories, searchPlaces, type PlaceSearch } from './places.api';
import { PlaceSearchCard } from './place-search-card';
import { SourceCredits } from '@/components/source-credits';

const schema = z.object({
  cityId: z.uuid('Выберите город'),
  category: z.enum([
    'interesting_places',
    'museums',
    'historic',
    'architecture',
    'natural',
  ]),
  query: z
    .string()
    .trim()
    .max(100, 'Не больше 100 символов')
    .refine(
      (value) => !value || value.length >= 3,
      'Введите не меньше 3 символов или оставьте поле пустым',
    ),
});
const selectClass =
  'h-12 w-full rounded-xl border border-border bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

function PlacesSearch({ trip }: { trip: Trip }) {
  const [submitted, setSubmitted] = useState<PlaceSearch | null>(null);
  const form = useForm<PlaceSearch>({
    resolver: zodResolver(schema),
    defaultValues: {
      cityId: trip.cities[0]?.id ?? '',
      category: 'interesting_places',
      query: '',
    },
  });
  const search = useQuery({
    queryKey: ['places', trip.id, submitted],
    queryFn: ({ signal }) => searchPlaces(trip.id, submitted!, signal),
    enabled: !!submitted,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useTripAuthError(search.error);
  const city = trip.cities.find((city) => city.id === submitted?.cityId);
  return (
    <>
      <form
        noValidate
        onSubmit={form.handleSubmit((input) => {
          setSubmitted(input);
          if (submitted && JSON.stringify(submitted) === JSON.stringify(input))
            void search.refetch();
        })}
        className="mt-8 grid gap-5 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto] lg:items-end"
      >
        <div className="space-y-2">
          <label htmlFor="places-city" className="text-xs font-semibold">
            Город путешествия
          </label>
          <select
            id="places-city"
            className={selectClass}
            {...form.register('cityId')}
          >
            {trip.cities.map((city) => (
              <option value={city.id} key={city.id}>
                {city.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="places-category" className="text-xs font-semibold">
            Что посмотреть
          </label>
          <select
            id="places-category"
            className={selectClass}
            {...form.register('category')}
          >
            {Object.entries(placeCategories).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="places-query" className="text-xs font-semibold">
            Название · необязательно
          </label>
          <Input
            id="places-query"
            maxLength={100}
            placeholder="От 3 символов"
            aria-invalid={Boolean(form.formState.errors.query)}
            aria-describedby={
              form.formState.errors.query ? 'places-query-error' : undefined
            }
            {...form.register('query')}
          />
          {form.formState.errors.query && (
            <p
              id="places-query-error"
              role="alert"
              className="text-xs leading-5 text-destructive"
            >
              {form.formState.errors.query.message}
            </p>
          )}
        </div>
        <Button type="submit" disabled={search.isFetching}>
          {search.isFetching ? (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <Search aria-hidden="true" />
          )}
          Найти места
        </Button>
      </form>
      {submitted && (
        <p className="mt-5 text-xs leading-6 text-muted-foreground">
          {city?.name} · {placeCategories[submitted.category]} · 10 км от центра
        </p>
      )}
      {search.isFetching && (
        <p role="status" className="mt-7 text-sm text-muted-foreground">
          Ищем достопримечательности
        </p>
      )}
      {search.isError && (
        <div className="mt-6 rounded-xl bg-destructive/5 p-5">
          <p role="alert" className="text-sm leading-7 text-destructive">
            {search.error.message}
          </p>
          <Button
            variant="ghost"
            className="mt-3"
            onClick={() => void search.refetch()}
          >
            Повторить поиск
          </Button>
        </div>
      )}
      {!submitted && (
        <p className="mt-8 rounded-2xl border border-dashed border-border p-8 text-sm leading-7 text-muted-foreground">
          Выберите город и найдите своё следующее место
        </p>
      )}
      {search.isSuccess && !search.isFetching && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {search.data.items.length ? (
            search.data.items.map((place, index) => (
              <PlaceSearchCard
                key={`${submitted!.cityId}-${place.providerId}`}
                tripId={trip.id}
                cityId={submitted!.cityId}
                place={place}
                index={index}
              />
            ))
          ) : (
            <p className="col-span-full py-14 text-center text-sm text-muted-foreground">
              Ничего не найдено — попробуйте другое название
            </p>
          )}
        </div>
      )}
      <SourceCredits>
        <p>
          Данные ·{' '}
          <a href="https://opentripmap.com/" target="_blank" rel="noreferrer">
            OpenTripMap
          </a>{' '}
          ·{' '}
          <a
            href="https://opendatacommons.org/licenses/odbl/1-0/"
            target="_blank"
            rel="noreferrer"
          >
            ODbL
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
      </SourceCredits>
    </>
  );
}

export function PlacesView({ id }: { id: string }) {
  const trip = useQuery({
    queryKey: tripKeys.detail(id),
    queryFn: ({ signal }) => getTrip(id, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  useTripAuthError(trip.error);
  if (trip.isPending)
    return (
      <p
        role="status"
        className="mx-auto max-w-7xl px-6 py-12 text-sm text-muted-foreground"
      >
        Загружаем путешествие
      </p>
    );
  if (trip.isError)
    return (
      <section className="mx-auto max-w-7xl px-6 py-12">
        <h1 className="font-display text-3xl">
          Не удалось открыть достопримечательности
        </h1>
        <p role="alert" className="mt-4 text-sm text-destructive">
          {trip.error.message}
        </p>
        <Button asChild className="mt-6">
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </section>
    );
  return (
    <section className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8 sm:py-12">
      <Link
        href={`/trips/${id}`}
        className="mb-7 inline-flex items-center gap-2 rounded text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />К путешествию
      </Link>
      <p className="mb-3 break-words text-xs font-semibold text-primary">
        {trip.data.title}
      </p>
      <h1 className="font-display text-5xl tracking-[-0.035em] sm:text-6xl">
        Что посмотреть
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
        Места, ради которых стоит свернуть с маршрута
      </p>
      <PlacesSearch
        key={`${trip.data.id}-${trip.data.cities.map((city) => city.id).join('-')}`}
        trip={trip.data}
      />
    </section>
  );
}
