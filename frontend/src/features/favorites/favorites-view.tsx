'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { PlaceOverview } from '@/features/places/place-overview';
import type { Place } from '@/features/places/places.api';
import { changeFavorite, favoriteKeys, listFavorites } from './favorites.api';
import { FavoriteTripForm } from './favorite-trip-form';
import { useFavoriteAuthError } from './use-favorite-auth-error';

function FavoriteCard({
  place,
  selected,
  pending,
  onSelect,
  onRemove,
}: {
  place: Place;
  selected: boolean;
  pending: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const titleId = useId();
  return (
    <article
      aria-labelledby={titleId}
      className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6"
    >
      <PlaceOverview place={place} titleId={titleId} compact />
      <div className="mt-5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <Button
          className="px-3"
          disabled={pending || selected}
          onClick={onSelect}
        >
          <Plus aria-hidden="true" />
          Добавить в путешествие
        </Button>
        <Button
          variant="ghost"
          disabled={pending}
          onClick={onRemove}
          aria-label={`Убрать ${place.name} из избранного`}
        >
          <Trash2 aria-hidden="true" />
          Убрать
        </Button>
      </div>
      {selected && <FavoriteTripForm place={place} onClose={onSelect} />}
    </article>
  );
}

export function FavoritesView() {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const query = useQuery({
    queryKey: favoriteKeys.list(page),
    queryFn: ({ signal }) => listFavorites(page, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const remove = useMutation({
    mutationFn: (placeId: string) => changeFavorite({ placeId, saved: false }),
    retry: false,
    async onSuccess(result) {
      client.setQueryData(favoriteKeys.status(result.placeId), result);
      if (selected === result.placeId) setSelected(null);
      if (query.data?.items.length === 1 && page > 1)
        setPage((value) => value - 1);
      await client.invalidateQueries({ queryKey: favoriteKeys.lists });
    },
  });
  useFavoriteAuthError(query.error);
  useFavoriteAuthError(remove.error);
  return (
    <section className="mx-auto max-w-7xl px-6 py-12 sm:py-18">
      <p className="mb-3 text-xs font-semibold text-primary">
        Места для будущих путешествий
      </p>
      <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
        Избранное
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
        Сохраняйте интересные места, а когда определитесь с поездкой —
        добавляйте их в план на подходящий день
      </p>
      {query.isPending && (
        <p
          role="status"
          className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"
        >
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          Загружаем избранное
        </p>
      )}
      {query.isError && (
        <div className="mt-7 rounded-xl bg-destructive/5 p-5">
          <p role="alert" className="text-sm leading-7 text-destructive">
            {query.error.message}
          </p>
          <Button
            variant="ghost"
            className="mt-3"
            onClick={() => void query.refetch()}
          >
            Повторить загрузку
          </Button>
        </div>
      )}
      {remove.error && (
        <p role="alert" className="mt-6 text-sm leading-7 text-destructive">
          {remove.error.message}
        </p>
      )}
      {query.data &&
        (query.data.total ? (
          <>
            <p className="mt-6 text-xs text-muted-foreground">
              Сохранено мест · {query.data.total}
            </p>
            <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
              {query.data.items.map(({ place }) => (
                <FavoriteCard
                  key={place.id}
                  place={place}
                  selected={selected === place.id}
                  pending={remove.isPending}
                  onSelect={() =>
                    setSelected((value) =>
                      value === place.id ? null : place.id,
                    )
                  }
                  onRemove={() => remove.mutate(place.id)}
                />
              ))}
            </div>
            {query.data.total > query.data.pageSize && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-xs">
                <Button
                  variant="ghost"
                  disabled={page === 1 || remove.isPending}
                  onClick={() => {
                    setPage((value) => value - 1);
                    setSelected(null);
                  }}
                >
                  Назад
                </Button>
                <span>
                  Страница {page} из{' '}
                  {Math.ceil(query.data.total / query.data.pageSize)}
                </span>
                <Button
                  variant="ghost"
                  disabled={
                    page * query.data.pageSize >= query.data.total ||
                    remove.isPending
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
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-8 text-center">
            <Heart aria-hidden="true" className="mx-auto size-7 text-primary" />
            <h2 className="mt-4 font-display text-2xl">
              Здесь будут ваши любимые места
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">
              Откройте раздел «Что посмотреть» в любом путешествии и сохраните
              понравившееся место
            </p>
            <Button asChild className="mt-5">
              <Link href="/trips">Мои путешествия</Link>
            </Button>
          </div>
        ))}
    </section>
  );
}
