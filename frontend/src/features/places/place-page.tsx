'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, MapPin, Plus, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FavoriteButton } from '@/features/favorites/favorite-button';
import { FavoriteTripForm } from '@/features/favorites/favorite-trip-form';
import type { MapFocus } from '@/features/maps/trip-map';
import { TripError } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { articleSections } from './article-sections';
import { PlaceCredits } from './place-credits';
import { placeLabels } from './place-labels';
import { getPlacePage } from './place-page.api';

const TripMap = dynamic(
  () => import('@/features/maps/trip-map').then((module) => module.TripMap),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="h-64 animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none"
        aria-label="Загружаем карту"
      />
    ),
  },
);

export function PlacePage({ id, cityId }: { id: string; cityId?: string }) {
  const [adding, setAdding] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState(false);
  const [focus, setFocus] = useState<MapFocus>({ id: null, revision: 0 });
  const query = useQuery({
    queryKey: ['place-page', id],
    queryFn: ({ signal }) => getPlacePage(id, signal),
    retry: false,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useTripAuthError(query.error);
  const sections = useMemo(
    () =>
      articleSections(
        query.data?.article?.text || query.data?.description || '',
      ),
    [query.data],
  );
  if (query.isPending)
    return (
      <div role="status" className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8">
        <div className="h-[55vh] min-h-80 animate-pulse rounded-[2rem] bg-secondary motion-reduce:animate-none" />
        <p className="mt-6 text-sm text-muted-foreground">Загружаем место</p>
      </div>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-5xl px-6 py-20">
        <h1 className="font-display text-4xl">
          {query.error instanceof TripError && query.error.status === 404
            ? 'Место не найдено'
            : 'Не удалось открыть место'}
        </h1>
        <p role="alert" className="mt-5 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={() => void query.refetch()}>Повторить</Button>
          <Button asChild variant="ghost">
            <Link href="/favorites">В избранное</Link>
          </Button>
        </div>
      </section>
    );
  const place = query.data;
  const hasPhoto = place.image && !failedPhoto;
  return (
    <article className="mx-auto max-w-[1440px] px-4 pb-20 pt-5 sm:px-8 sm:pt-7">
      <section
        className={`relative isolate flex min-h-[30rem] flex-col justify-end overflow-hidden rounded-[1.7rem] p-6 sm:min-h-[36rem] sm:rounded-[2rem] sm:p-12 ${hasPhoto ? 'text-white' : 'bg-primary text-primary-foreground'}`}
      >
        {hasPhoto && (
          <>
            <Image
              src={place.image!.url}
              alt={place.name}
              fill
              unoptimized
              priority
              sizes="100vw"
              className="-z-20 object-cover"
              onError={() => setFailedPhoto(true)}
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/10 to-black/20" />
          </>
        )}
        {!hasPhoto && (
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-20 -z-10 size-[34rem] rounded-full border-[80px] border-white/[0.04]"
          />
        )}
        <nav
          aria-label="Навигация по месту"
          className="absolute left-6 top-6 sm:left-12 sm:top-9"
        >
          <Link
            href={cityId ? '/cities/' + cityId : '/trips'}
            className="inline-flex items-center gap-2 rounded-full bg-black/15 px-4 py-2 text-[11px] font-semibold backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            {cityId ? 'К городу' : 'Мои путешествия'}
          </Link>
        </nav>
        <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/75">
          Waypoint / места
        </p>
        <h1 className="max-w-4xl text-balance font-display text-4xl leading-[1.05] tracking-[-0.035em] sm:text-6xl lg:text-7xl">
          {place.name}
        </h1>
        <div className="mt-6 flex flex-wrap gap-2">
          {placeLabels(place.kinds).map((label) => (
            <span
              key={label}
              className="rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-[11px] backdrop-blur-md"
            >
              {label}
            </span>
          ))}
        </div>
      </section>
      <div className="grid items-start gap-8 pb-4 pt-9 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-16 lg:pt-12">
        <section className="min-w-0 px-1 sm:px-3" aria-labelledby="about-place">
          <div className="mb-8 flex items-center gap-4">
            <span aria-hidden="true" className="h-px w-9 bg-accent" />
            <h2
              id="about-place"
              className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary"
            >
              Об этом месте
            </h2>
          </div>
          {sections.length ? (
            <div className="max-w-[46rem] space-y-9">
              {sections.map((section, index) => (
                <section key={index}>
                  {section.title && (
                    <h3 className="mb-4 font-display text-2xl tracking-tight sm:text-3xl">
                      {section.title}
                    </h3>
                  )}
                  <div className="space-y-5">
                    {section.paragraphs.map((paragraph, number) => (
                      <p
                        key={number}
                        className={`whitespace-pre-line text-pretty leading-[1.9] ${index === 0 && number === 0 ? 'text-[17px] text-foreground sm:text-lg' : 'text-sm text-muted-foreground sm:text-[15px]'}`}
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <p className="text-sm leading-7 text-muted-foreground">
              Подробное описание пока недоступно
            </p>
          )}
          <PlaceCredits
            place={place}
            articleSource={place.article?.sourceUrl}
          />
        </section>
        <aside className={`space-y-5 ${adding ? '' : 'lg:sticky lg:top-7'}`}>
          <section className="rounded-[1.5rem] border border-border bg-card p-5 shadow-[0_12px_40px_-30px_#222b2640]">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              В ваш маршрут
            </p>
            <FavoriteButton placeId={place.id} />
            <Button
              className="mt-3 w-full"
              onClick={() => setAdding((value) => !value)}
            >
              {adding ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {adding ? 'Закрыть' : 'Добавить в путешествие'}
            </Button>
            {adding && (
              <FavoriteTripForm
                place={place}
                onClose={() => setAdding(false)}
              />
            )}
          </section>
          <section className="overflow-hidden rounded-[1.5rem] border border-border bg-card p-3">
            <TripMap
              placeId={place.id}
              points={[
                {
                  id: place.id,
                  name: place.name,
                  latitude: place.latitude,
                  longitude: place.longitude,
                },
              ]}
              focus={focus}
              onSelect={(value) =>
                setFocus((current) => ({
                  id: value,
                  revision: current.revision + 1,
                }))
              }
              overviewZoom={15}
              className="h-64"
            />
            <div className="flex items-start gap-2.5 px-2 py-4 text-xs text-muted-foreground">
              <MapPin
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <span>
                {place.latitude.toFixed(5)}, {place.longitude.toFixed(5)}
              </span>
            </div>
          </section>
          <Link
            href="/favorites"
            className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-primary"
          >
            Больше сохранённых мест
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </aside>
      </div>
    </article>
  );
}
