'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getPlace } from './places.api';

export function PlaceResolver({
  tripId,
  cityId,
  providerId,
}: {
  tripId?: string;
  cityId: string;
  providerId: string;
}) {
  const router = useRouter();
  const query = useQuery({
    queryKey: ['place', tripId, cityId, providerId],
    queryFn: ({ signal }) => getPlace(tripId, cityId, providerId, signal),
    retry: false,
    staleTime: 300_000,
  });
  useTripAuthError(query.error);
  useEffect(() => {
    if (query.data)
      router.replace(
        `/places/${query.data.id}${tripId ? '' : '?city=' + cityId}`,
      );
  }, [query.data, router, tripId, cityId]);
  return (
    <div className="mx-auto max-w-5xl px-6 py-20">
      {query.isError ? (
        <>
          <p role="alert" className="text-sm text-muted-foreground">
            {query.error.message}
          </p>
          <Button
            variant="ghost"
            className="mt-4"
            onClick={() => void query.refetch()}
          >
            Повторить
          </Button>
        </>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Открываем место
        </p>
      )}
    </div>
  );
}
