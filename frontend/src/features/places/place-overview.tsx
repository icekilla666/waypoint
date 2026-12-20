'use client';

import { ImageOff } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { PlaceCredits } from './place-credits';
import { useState } from 'react';
import type { Place } from './places.api';

function PlacePhoto({
  image,
  name,
}: {
  image: NonNullable<Place['image']>;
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
    </figure>
  );
}

export function PlaceOverview({
  place,
  titleId,
  compact = false,
}: {
  place: Place;
  titleId: string;
  compact?: boolean;
}) {
  return (
    <>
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
      <h2 id={titleId} className="mt-6 break-words font-display text-3xl">
        <Link href={`/places/${place.id}`}>{place.name}</Link>
      </h2>
      <p
        className={`mt-5 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground ${compact ? 'line-clamp-3' : ''}`}
      >
        {place.description
          ? place.description.replace(/[.。]+\s*$/u, '')
          : 'Описание пока недоступно у источника'}
      </p>
      <Link
        href={`/places/${place.id}`}
        className="mt-4 inline-flex text-xs font-semibold text-primary underline underline-offset-4"
      >
        О месте
      </Link>
      <PlaceCredits place={place} />
    </>
  );
}
