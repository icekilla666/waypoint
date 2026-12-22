'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { SourceCredits } from '@/components/source-credits';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ImageCredit } from '@/features/places/place-credits';
import { PlaceSearchCard } from '@/features/places/place-search-card';
import {
  placeCategories,
  searchPlaces,
  type PlaceSearch,
} from '@/features/places/places.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { CityCover, useCityCover } from './city-cover';
import { getDestination } from './destinations.api';

function Sights({ cityId }: { cityId: string }) {
  const [input, setInput] = useState<PlaceSearch>({
    cityId,
    query: '',
    category: 'interesting_places',
  });
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const search = useQuery({
    queryKey: ['destination-places', input],
    queryFn: ({ signal }) => searchPlaces(undefined, input, signal),
    staleTime: 60000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  useTripAuthError(search.error);
  function submit(category: PlaceSearch['category']) {
    const query = text.trim();
    if (query && query.length < 3) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (query === input.query && category === input.category)
      void search.refetch();
    else setInput({ cityId, category, query });
  }
  return (
    <section className="pt-8 sm:pt-12" aria-label="Достопримечательности">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Что посмотреть
        </h2>
        <form
          className="w-full sm:w-96"
          onSubmit={(event) => {
            event.preventDefault();
            submit(input.category);
          }}
        >
          <div className="relative">
            <Input
              type="search"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setInvalid(false);
              }}
              maxLength={100}
              aria-label="Название места"
              placeholder="Поиск по названию"
              className="rounded-full pr-14 pl-5"
              aria-invalid={invalid}
            />
            <Button
              type="submit"
              className="absolute top-1 right-1 rounded-full"
              size="icon"
              aria-label="Найти место"
            >
              <Search aria-hidden="true" />
            </Button>
          </div>
          {invalid && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              Введите от трёх символов или очистите поле
            </p>
          )}
        </form>
      </div>
      <div
        role="group"
        aria-label="Категории"
        className="mt-6 flex flex-wrap gap-2"
      >
        {(Object.keys(placeCategories) as PlaceSearch['category'][]).map(
          (category) => (
            <Button
              key={category}
              variant={input.category === category ? 'default' : 'ghost'}
              className="h-10 rounded-full px-4 text-[13px] aria-[pressed=false]:bg-secondary/65 aria-[pressed=false]:hover:bg-secondary"
              aria-pressed={input.category === category}
              onClick={() => submit(category)}
            >
              {placeCategories[category]}
            </Button>
          ),
        )}
      </div>
      {search.isPending ? (
        <p role="status" className="py-12 text-muted-foreground">
          Ищем места
        </p>
      ) : search.isError ? (
        <div
          role="alert"
          className="mt-7 flex flex-wrap items-center gap-3 text-sm"
        >
          {search.error.message}
          <Button variant="ghost" onClick={() => void search.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <>
          <div
            className="my-5 flex flex-wrap items-center gap-3 text-sm text-muted-foreground"
            role="status"
          >
            {search.data.items.length
              ? `Показано мест: ${search.data.items.length} · До ${search.data.radiusMeters / 1000} км от центра`
              : 'Ничего не найдено'}
            {(input.query || input.category !== 'interesting_places') && (
              <button
                className="font-semibold text-primary hover:underline"
                onClick={() => {
                  setInput({
                    cityId,
                    query: '',
                    category: 'interesting_places',
                  });
                  setText('');
                  setInvalid(false);
                }}
              >
                Сбросить фильтры
              </button>
            )}
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {search.data.items.map((place, index) => (
              <PlaceSearchCard
                key={place.providerId}
                cityId={cityId}
                place={place}
                index={index}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function Destination({
  id,
  backHref,
}: {
  id: string;
  backHref: string;
}) {
  const city = useQuery({
    queryKey: ['destination', id],
    queryFn: ({ signal }) => getDestination(id, signal),
    staleTime: 600000,
    retry: false,
  });
  useTripAuthError(city.error);
  const cover = useCityCover(id, city.isSuccess);
  if (city.isPending)
    return (
      <p
        role="status"
        className="mx-auto max-w-[1392px] p-8 text-muted-foreground"
      >
        Загружаем город
      </p>
    );
  if (city.isError)
    return (
      <div className="mx-auto max-w-[1392px] p-8">
        <p role="alert">{city.error.message}</p>
        <Button variant="ghost" onClick={() => void city.refetch()}>
          Повторить
        </Button>
        <Link className="text-primary" href={backHref}>
          К направлениям
        </Link>
      </div>
    );
  const { name, country, region } = city.data;
  return (
    <>
      <section className="relative isolate overflow-hidden bg-primary text-white">
        <CityCover key={cover?.url} url={cover?.url} />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#102b22]/95 via-[#102b22]/55 to-[#102b22]/10" />
        <div className="mx-auto flex min-h-72 max-w-[1392px] flex-col items-start justify-between gap-8 px-5 pt-7 pb-10 sm:min-h-80 sm:px-8 sm:pb-12">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm font-semibold backdrop-blur-md"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Направления
          </Link>
          <div className="max-w-full">
            <p className="mb-2 text-base font-semibold wrap-anywhere">
              {[region, country]
                .filter((value) => value && value !== name)
                .join(', ')}
            </p>
            <h1 className="max-w-4xl font-display text-5xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-7xl">
              {name}
            </h1>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-[1392px] px-5 pb-12 sm:px-8">
        <Sights cityId={id} />
        <SourceCredits>
          <p>
            Данные ·{' '}
            <a
              href="https://www.geoapify.com/"
              target="_blank"
              rel="noreferrer"
            >
              Geoapify
            </a>{' '}
            ·{' '}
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
          {cover && <ImageCredit image={cover} />}
        </SourceCredits>
      </div>
    </>
  );
}
