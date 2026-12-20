'use client';

import { ImageOff, MapPin } from 'lucide-react';
import Image from 'next/image';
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
      <figcaption className="mt-3 break-words text-[10px] leading-5 text-muted-foreground">
        Фото{image.author ? ` · ${image.author}` : ''} ·{' '}
        {image.license && image.licenseUrl && (
          <>
            <a
              href={image.licenseUrl}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2"
            >
              {image.license}
            </a>{' '}
            ·{' '}
          </>
        )}
        <a
          href={image.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          Источник
        </a>
      </figcaption>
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
        {place.name}
      </h2>
      <p className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
        {place.latitude.toFixed(5)}, {place.longitude.toFixed(5)}
      </p>
      <p
        className={`mt-5 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground ${compact ? 'line-clamp-3' : ''}`}
      >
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
    </>
  );
}
