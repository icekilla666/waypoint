'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { useState } from 'react';
import { z } from 'zod';

import { imageSchema } from '@/features/places/places.api';
import { loadPlacePreview } from '@/features/places/preview-queue';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { requestDestination } from './destinations.api';

export function cityCoverOptions(id: string, enabled = true) {
  return queryOptions({
    queryKey: ['destination-cover', id],
    queryFn: ({ signal }) =>
      loadPlacePreview(async () => {
        const data = await requestDestination(
          '/' + encodeURIComponent(id) + '/cover',
          signal,
        );
        return z.object({ image: imageSchema.nullable() }).parse(data).image;
      }, signal),
    enabled,
    staleTime: 300000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useCityCover(id: string, enabled = true) {
  const query = useQuery(cityCoverOptions(id, enabled));
  useTripAuthError(query.error);
  return query.data;
}

export function CityCover({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  return url && !failed ? (
    <Image
      src={url}
      alt=""
      fill
      unoptimized
      className="-z-20 object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
      onError={() => setFailed(true)}
    />
  ) : (
    <div
      aria-hidden="true"
      className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_top_right,#d49b65,#729382_45%,#315c4c_85%)]"
    />
  );
}
