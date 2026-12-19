'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ActivityForm } from '@/features/itinerary/activity-form';
import {
  changeItinerary,
  type ActivityInput,
} from '@/features/itinerary/itinerary.api';
import type { Place } from '@/features/places/places.api';
import { canEditTrip } from '@/features/trips/trip-role';
import { listTrips, tripKeys, type Trip } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';

export function FavoriteTripForm({
  place,
  onClose,
}: {
  place: Place;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Trip | null>(null);
  const query = useQuery({
    queryKey: tripKeys.list(page),
    queryFn: ({ signal }) => listTrips(page, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const mutation = useMutation({
    mutationFn: (input: ActivityInput) => {
      if (!selected) throw new Error('Выберите путешествие');
      return changeItinerary(selected, {
        type: 'create',
        input: { ...input, placeId: place.id },
      });
    },
    retry: false,
    async onSuccess(result) {
      await client.cancelQueries({ queryKey: tripKeys.all });
      client.setQueryData(tripKeys.itinerary(result.id), result);
      await client.invalidateQueries({
        queryKey: tripKeys.all,
        predicate: (entry) => entry.queryKey[1] !== 'itinerary',
      });
    },
  });
  useTripAuthError(query.error);
  useTripAuthError(mutation.error);
  if (mutation.isSuccess)
    return (
      <div className="mt-5 border-t border-border pt-5">
        <p role="status" className="text-sm leading-7 text-primary">
          Место добавлено в путешествие
        </p>
        <Button asChild variant="ghost" className="mt-3">
          <Link href={`/trips/${mutation.data.id}/plan`}>
            Открыть план по дням
          </Link>
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Закрыть
        </Button>
      </div>
    );
  return (
    <section
      className="mt-5 border-t border-border pt-5"
      aria-label="Добавление избранного места в путешествие"
    >
      <h3 className="font-display text-xl">Выберите путешествие и день</h3>
      <p className="mt-3 text-xs leading-6 text-muted-foreground">
        В путешествии должен быть город рядом с этим местом — при необходимости
        сначала добавьте его в настройках поездки
      </p>
      {query.isPending && (
        <p role="status" className="mt-4 text-xs text-muted-foreground">
          Загружаем путешествия
        </p>
      )}
      {query.isError && (
        <div className="mt-4">
          <p role="alert" className="text-xs leading-6 text-destructive">
            {query.error.message}
          </p>
          <Button variant="ghost" onClick={() => void query.refetch()}>
            Повторить загрузку
          </Button>
        </div>
      )}
      {query.data && (
        <>
          {query.data.items.length ? (
            <label className="mt-5 block text-xs font-semibold">
              Путешествие
              <select
                value={selected?.id ?? ''}
                disabled={mutation.isPending}
                className="mt-2 h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                onChange={(event) => {
                  setSelected(
                    query.data.items.find(
                      (trip) =>
                        trip.id === event.target.value &&
                        canEditTrip(trip.role),
                    ) ?? null,
                  );
                  mutation.reset();
                }}
              >
                <option value="">Выберите из списка</option>
                {query.data.items.map((trip) => (
                  <option
                    key={trip.id}
                    value={trip.id}
                    disabled={!canEditTrip(trip.role)}
                  >
                    {trip.title}
                    {canEditTrip(trip.role) ? '' : ' · только просмотр'}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              Путешествий пока нет ·{' '}
              <Link
                href="/trips/new"
                className="font-semibold text-primary underline underline-offset-2"
              >
                Создать путешествие
              </Link>
            </p>
          )}
          {query.data.total > query.data.pageSize && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <Button
                variant="ghost"
                disabled={mutation.isPending || page === 1}
                onClick={() => {
                  setPage((value) => value - 1);
                  setSelected(null);
                }}
              >
                Назад
              </Button>
              <span>
                {page} из {Math.ceil(query.data.total / query.data.pageSize)}
              </span>
              <Button
                variant="ghost"
                disabled={
                  mutation.isPending ||
                  page * query.data.pageSize >= query.data.total
                }
                onClick={() => {
                  setPage((value) => value + 1);
                  setSelected(null);
                }}
              >
                Далее
              </Button>
            </div>
          )}
        </>
      )}
      {selected && (
        <div className="mt-5">
          <p className="mb-5 text-xs leading-6 text-muted-foreground">
            Города · {selected.cities.map((city) => city.name).join(', ')}
          </p>
          <ActivityForm
            key={selected.id}
            trip={selected}
            date={selected.startDate}
            initialTitle={place.name}
            pending={mutation.isPending}
            error={mutation.error}
            onSubmit={(input) => mutation.mutate(input)}
            onClose={onClose}
            onReload={() => {
              setSelected(null);
              mutation.reset();
              void query.refetch();
            }}
          />
        </div>
      )}
      {!selected && (
        <Button variant="ghost" className="mt-4" onClick={onClose}>
          Отмена
        </Button>
      )}
    </section>
  );
}
