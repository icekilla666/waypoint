'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, Plus } from 'lucide-react';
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
import { PlaceOverview } from './place-overview';
import { FavoriteButton } from '@/features/favorites/favorite-button';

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
      <PlaceOverview place={place} titleId="place-title" />
      <FavoriteButton placeId={place.id} />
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
