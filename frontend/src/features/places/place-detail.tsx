'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageOff, LoaderCircle, MapPin, Plus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ActivityForm } from '@/features/itinerary/activity-form';
import {
  changeItinerary,
  type ActivityInput,
} from '@/features/itinerary/itinerary.api';
import { canEditTrip } from '@/features/trips/trip-role';
import { tripKeys, type Trip } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getPlace } from './places.api';

function PlacePhoto({
  image,
  name,
}: {
  image: NonNullable<Awaited<ReturnType<typeof getPlace>>['image']>;
  name: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-secondary">
        {failed ? (
          <p className="flex h-full items-center justify-center px-6 text-center text-xs text-muted-foreground">
            Фотография временно недоступна
          </p>
        ) : (
          <Image
            src={image.url}
            alt={name}
            fill
            sizes="(min-width: 1024px) 640px, 100vw"
            unoptimized
            className="object-cover"
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <figcaption className="mt-3 break-words text-[10px] leading-5 text-muted-foreground">
        Фото · {image.author} ·{' '}
        <a
          href={image.licenseUrl}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          {image.license}
        </a>{' '}
        ·{' '}
        <a
          href={image.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          Wikimedia Commons
        </a>
      </figcaption>
    </figure>
  );
}

export function PlaceDetail({
  trip,
  cityId,
  providerId,
  onReload,
}: {
  trip: Trip;
  cityId: string;
  providerId: string;
  onReload: () => void;
}) {
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [version, setVersion] = useState(trip.updatedAt);
  const query = useQuery({
    queryKey: ['place', trip.id, cityId, providerId],
    queryFn: ({ signal }) => getPlace(trip.id, cityId, providerId, signal),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const mutation = useMutation({
    mutationFn: (input: ActivityInput) =>
      changeItinerary(
        { id: trip.id, updatedAt: version },
        { type: 'create', input },
      ),
    retry: false,
    async onSuccess(result) {
      await client.cancelQueries({ queryKey: tripKeys.all });
      client.setQueryData(tripKeys.itinerary(trip.id), result);
      setAdding(false);
      await client.invalidateQueries({
        queryKey: tripKeys.all,
        predicate: (entry) => entry.queryKey[1] !== 'itinerary',
      });
    },
  });
  useTripAuthError(query.error);
  useTripAuthError(mutation.error);
  if (query.isPending)
    return (
      <p
        role="status"
        className="rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground"
      >
        Загружаем описание и фотографию
      </p>
    );
  if (query.isError)
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <p role="alert" className="text-sm leading-7 text-destructive">
          {query.error.message}
        </p>
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => void query.refetch()}
        >
          Повторить загрузку
        </Button>
      </div>
    );
  const place = query.data;
  return (
    <article
      aria-labelledby="place-title"
      className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-7"
    >
      {place.image ? (
        <PlacePhoto
          key={place.image.url}
          image={place.image}
          name={place.name}
        />
      ) : (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-xl bg-secondary/60 text-muted-foreground">
          <ImageOff aria-hidden="true" className="size-7" />
          <p className="text-xs">Фотография пока недоступна</p>
        </div>
      )}
      <h2 id="place-title" className="mt-6 break-words font-display text-3xl">
        {place.name}
      </h2>
      <p className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
        {place.latitude.toFixed(5)}, {place.longitude.toFixed(5)}
      </p>
      <p className="mt-5 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground">
        {place.description
          ? place.description.replace(/[.。]+\s*$/u, '')
          : 'Описание пока недоступно у источника'}
      </p>
      {place.descriptionUrl && place.description && (
        <p className="mt-4 text-[10px] leading-5 text-muted-foreground">
          Сокращённый текст ·{' '}
          <a
            href={place.descriptionUrl}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Википедия
          </a>{' '}
          ·{' '}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            CC BY-SA 4.0
          </a>
        </p>
      )}
      <a
        href={place.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-block text-xs font-semibold text-primary underline underline-offset-4"
      >
        Открыть в OpenTripMap
      </a>
      {mutation.isSuccess && (
        <p
          role="status"
          className="mt-6 rounded-xl bg-secondary p-4 text-xs leading-6 text-primary"
        >
          Место добавлено ·{' '}
          <Link
            href={`/trips/${trip.id}/plan`}
            className="font-bold underline underline-offset-2"
          >
            Открыть план по дням
          </Link>
        </p>
      )}
      {canEditTrip(trip.role) && !adding && (
        <Button
          className="mt-6 flex w-full"
          onClick={() => {
            mutation.reset();
            setVersion(trip.updatedAt);
            setAdding(true);
          }}
        >
          <Plus aria-hidden="true" />
          Добавить в план
        </Button>
      )}
      {adding && canEditTrip(trip.role) && (
        <div className="mt-7 border-t border-border pt-6">
          <h3 className="mb-5 font-display text-2xl">Когда посетить</h3>
          <ActivityForm
            trip={trip}
            date={trip.startDate}
            initialTitle={place.name}
            pending={mutation.isPending}
            error={mutation.error}
            onSubmit={(input) =>
              mutation.mutate({ ...input, placeId: place.id })
            }
            onClose={() => setAdding(false)}
            onReload={() => {
              mutation.reset();
              setAdding(false);
              onReload();
            }}
          />
        </div>
      )}
      {trip.role === 'VIEWER' && (
        <p className="mt-6 text-xs leading-6 text-muted-foreground">
          Добавлять места в план могут владелец и редакторы путешествия
        </p>
      )}
      {mutation.isPending && (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 text-xs text-primary"
        >
          <LoaderCircle
            className="size-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          Сохраняем место в плане
        </p>
      )}
    </article>
  );
}
