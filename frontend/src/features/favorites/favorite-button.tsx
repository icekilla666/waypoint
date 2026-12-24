'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { changeFavorite, favoriteKeys, getFavorite } from './favorites.api';
import { useFavoriteAuthError } from './use-favorite-auth-error';

export function FavoriteButton({ placeId }: { placeId: string }) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: favoriteKeys.status(placeId),
    queryFn: ({ signal }) => getFavorite(placeId, signal),
    retry: false,
    staleTime: 0,
  });
  const mutation = useMutation({
    mutationFn: changeFavorite,
    retry: false,
    async onSuccess(result) {
      client.setQueryData(favoriteKeys.status(placeId), result);
      await client.invalidateQueries({ queryKey: favoriteKeys.lists });
    },
  });
  useFavoriteAuthError(query.error);
  useFavoriteAuthError(mutation.error);
  if (query.isError)
    return (
      <div className="min-w-0">
        <p role="alert" className="text-xs leading-6 text-destructive">
          {query.error.message}
        </p>
        <Button
          className="h-auto min-h-12 w-full px-3"
          variant="ghost"
          onClick={() => void query.refetch()}
        >
          Повторить проверку избранного
        </Button>
      </div>
    );
  const saved = query.data?.saved ?? false;
  return (
    <div className="min-w-0">
      <Button
        variant="ghost"
        className="w-full bg-secondary/70 px-3 text-primary"
        disabled={query.isPending || mutation.isPending}
        aria-pressed={saved}
        aria-label={
          saved ? 'Убрать место из избранного' : 'Сохранить место в избранное'
        }
        onClick={() => mutation.mutate({ placeId, saved: !saved })}
      >
        {query.isPending || mutation.isPending ? (
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Heart
            aria-hidden="true"
            className={saved ? 'fill-primary text-primary' : ''}
          />
        )}
        {query.isPending ? 'Проверяем…' : saved ? 'В избранном' : 'В избранное'}
      </Button>
      {mutation.error && (
        <p role="alert" className="mt-3 text-xs leading-6 text-destructive">
          {mutation.error.message}
        </p>
      )}
    </div>
  );
}
