'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarDays,
  CirclePlus,
  MountainSnow,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';

import { SourceCredits } from '@/components/source-credits';
import { Button } from '@/components/ui/button';
import { ImageCredit } from '@/features/places/place-credits';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getCover, getHighlights, getUpcoming } from './home.api';
import { dateRange, localDate, startLabel } from './trip-dates';

function Cover({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      {url && !failed ? (
        <Image
          src={url}
          alt=""
          fill
          unoptimized
          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 bg-linear-to-br from-primary via-[#497866] to-[#a5bba0]">
          <MountainSnow
            aria-hidden="true"
            className="absolute -right-7 -bottom-16 size-64 text-white/20"
            strokeWidth={0.65}
          />
        </div>
      )}
      <div className="absolute inset-0 bg-linear-to-t from-[#081d16]/95 via-[#081d16]/25 to-transparent" />
    </>
  );
}

function Collection({
  title,
  href,
  action,
  children,
}: {
  title: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-4 mb-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 className="text-[22px] leading-tight font-extrabold tracking-tight sm:text-[27px]">
          {title}
        </h2>
        <Link
          href={href}
          className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
        >
          {action}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      {children}
    </section>
  );
}

function Retry({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center gap-3 text-sm">
      Не удалось загрузить данные
      <Button variant="ghost" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  );
}

export function Collections({ userId }: { userId?: string }) {
  const [today, setToday] = useState(() => localDate(new Date()));
  useEffect(() => {
    const update = () => setToday(localDate(new Date()));
    const interval = window.setInterval(update, 60000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', update);
    };
  }, []);
  const upcoming = useQuery({
    queryKey: ['trips', 'upcoming', userId, today],
    queryFn: ({ signal }) => getUpcoming(today, signal),
    enabled: !!userId,
    staleTime: 0,
    retry: false,
  });
  useTripAuthError(upcoming.error);
  const trips = upcoming.isSuccess ? upcoming.data : [];
  const covers = useQueries({
    queries: trips.map((trip) => ({
      queryKey: ['trips', 'cover', trip.id, trip.updatedAt],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getCover(trip.id, signal),
      staleTime: 300000,
      retry: false,
    })),
  });
  const highlights = useQuery({
    queryKey: ['place-highlights'],
    queryFn: ({ signal }) => getHighlights(signal),
    staleTime: 300000,
  });
  const places = highlights.data ?? [];
  return (
    <>
      {userId && (
        <Collection
          title="Ближайшие путешествия"
          action="Все путешествия"
          href="/trips"
        >
          {upcoming.isPending ? (
            <div
              role="status"
              aria-label="Загружаем поездки"
              className="h-44 rounded-3xl bg-secondary motion-safe:animate-pulse"
            />
          ) : upcoming.isError ? (
            <Retry onRetry={() => void upcoming.refetch()} />
          ) : (
            <div
              className={`grid gap-4 ${trips.length === 2 ? 'sm:grid-cols-2 lg:grid-cols-[1fr_1fr_11rem]' : trips.length === 1 ? 'sm:grid-cols-[1fr_12rem]' : ''}`}
            >
              {trips.map((trip, index) => (
                <Link
                  key={trip.id}
                  href={'/trips/' + trip.id}
                  className="group relative isolate flex min-h-44 min-w-0 flex-col items-start justify-between gap-6 overflow-hidden rounded-[1.35rem] bg-primary px-6 py-5 text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  <Cover
                    key={covers[index]?.data?.url}
                    url={covers[index]?.data?.url}
                  />
                  <span className="relative self-end rounded-full bg-[#fff1da] px-3.5 py-1.5 text-xs font-bold text-foreground">
                    {startLabel(trip.startDate, today)}
                  </span>
                  <div className="relative max-w-full">
                    <h3 className="line-clamp-2 text-2xl font-extrabold wrap-anywhere sm:text-[27px]">
                      {trip.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                      <CalendarDays
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      {dateRange(trip.startDate, trip.endDate)}
                    </p>
                  </div>
                </Link>
              ))}
              <Link
                href="/trips/new"
                className={`flex min-h-20 items-center justify-center gap-3 rounded-[1.35rem] bg-secondary/75 p-5 text-center text-sm font-bold transition-colors hover:bg-secondary ${trips.length === 2 ? 'sm:col-span-2 lg:col-span-1 lg:flex-col' : trips.length ? 'sm:flex-col' : 'sm:min-h-28'}`}
              >
                <CirclePlus
                  aria-hidden="true"
                  strokeWidth={1.4}
                  className="size-8 shrink-0 text-primary"
                />
                {trips.length
                  ? 'Новое путешествие'
                  : 'Запланировать путешествие'}
              </Link>
            </div>
          )}
        </Collection>
      )}
      {(highlights.isPending || highlights.isError || places.length > 0) && (
        <Collection
          title="Куда отправиться"
          action="Найти город"
          href={userId ? '/cities' : '/login?next=cities'}
        >
          {highlights.isPending ? (
            <div
              role="status"
              aria-label="Загружаем места"
              className="h-52 rounded-3xl bg-secondary motion-safe:animate-pulse"
            />
          ) : highlights.isError ? (
            <Retry onRetry={() => void highlights.refetch()} />
          ) : (
            <div className="grid grid-flow-col auto-cols-[77%] snap-x gap-4 overflow-x-auto pb-2 sm:auto-cols-[42%] md:auto-cols-[31%] lg:auto-cols-fr">
              {places.map((place) => (
                <Link
                  key={place.id}
                  href={(userId ? '/' : '/login?next=') + 'places/' + place.id}
                  className="group relative flex min-h-56 min-w-0 snap-start items-end overflow-hidden rounded-[1.35rem] bg-primary p-5 text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
                >
                  <Cover key={place.image.url} url={place.image.url} />
                  <h3 className="relative line-clamp-3 font-display text-[22px] leading-tight font-bold wrap-anywhere">
                    {place.name}
                  </h3>
                </Link>
              ))}
            </div>
          )}
        </Collection>
      )}
      <SourceCredits>
        <p>
          Позитано ·{' '}
          <a
            href="https://unsplash.com/photos/a-view-of-a-town-on-the-edge-of-a-cliff-IuvZ3QXgwXQ"
            target="_blank"
            rel="noreferrer"
          >
            Kristijan Nikodinovski
          </a>{' '}
          ·{' '}
          <a
            href="https://unsplash.com/license"
            target="_blank"
            rel="noreferrer"
          >
            Unsplash License
          </a>
        </p>
        {trips.map((trip, index) => {
          const image = covers[index]?.data;
          return (
            image && (
              <ImageCredit key={trip.id} image={image} label={trip.title} />
            )
          );
        })}
        {places.length > 0 && (
          <p>
            Места ·{' '}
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
            </a>
          </p>
        )}
        {places.map((place) => (
          <ImageCredit
            key={place.id}
            image={place.image}
            label={
              <a href={place.sourceUrl} target="_blank" rel="noreferrer">
                {place.name}
              </a>
            }
          />
        ))}
      </SourceCredits>
    </>
  );
}
