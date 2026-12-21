'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { formatDistance } from '@/features/maps/route-format';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { getPlace } from './places.api';
import { loadPlacePreview } from './preview-queue';
import { placeLabels } from './place-labels';
import { PlaceCredits } from './place-credits';

type SearchPlace = {
  providerId: string;
  name: string;
  kinds: string;
  distanceMeters: number | null;
};

export function PlaceSearchCard({
  tripId,
  cityId,
  place,
  index,
}: {
  tripId?: string;
  cityId: string;
  place: SearchPlace;
  index: number;
}) {
  const element = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    if (element.current) observer.observe(element.current);
    return () => observer.disconnect();
  }, []);
  const query = useQuery({
    queryKey: ['place', tripId, cityId, place.providerId],
    queryFn: ({ signal }) =>
      loadPlacePreview(
        () => getPlace(tripId, cityId, place.providerId, signal),
        signal,
      ),
    enabled: visible,
    retry: false,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useTripAuthError(query.error);
  const image = query.data?.image;
  const href = query.data
    ? `/places/${query.data.id}${tripId ? '' : '?city=' + cityId}`
    : tripId
      ? `/trips/${tripId}/places/${place.providerId}?${new URLSearchParams({ city: cityId })}`
      : `/cities/${cityId}/places/${place.providerId}`;
  return (
    <article
      ref={element}
      className="group overflow-hidden rounded-[1.4rem] border border-border/70 bg-card shadow-[0_8px_32px_-24px_#222b2640]"
    >
      <Link
        href={href}
        className="block rounded-[1.4rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-secondary/60">
          {image && !failed ? (
            <Image
              src={image.url}
              alt={place.name}
              fill
              unoptimized
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
              onError={() => setFailed(true)}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_bottom_right,#d49b6533,transparent_65%)]">
              <MapPin
                aria-hidden="true"
                className={`size-9 text-primary/35 ${query.isFetching ? 'animate-pulse motion-reduce:animate-none' : ''}`}
              />
              <span className="absolute left-5 top-4 font-display text-6xl text-primary/10">
                {String(index + 1).padStart(2, '0')}
              </span>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/50 to-transparent p-4 pt-12">
            <span className="rounded-full bg-background/95 px-3 py-1 text-[10px] font-semibold text-primary">
              {placeLabels(place.kinds)[0] ?? 'Место'}
            </span>
            <span className="flex size-8 items-center justify-center rounded-full bg-background/95 text-primary">
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </span>
          </div>
        </div>
        <div className="p-5">
          <h2 className="font-display text-[1.55rem] leading-tight tracking-tight wrap-anywhere">
            {place.name}
          </h2>
          {place.distanceMeters !== null && (
            <p className="mt-3 text-[11px] text-muted-foreground">
              {formatDistance(place.distanceMeters)} от центра
            </p>
          )}
        </div>
      </Link>
      {query.data && (
        <div className="px-5 pb-3">
          <PlaceCredits place={query.data} />
        </div>
      )}
    </article>
  );
}
