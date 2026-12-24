'use client';

import { ArrowUpRight, LayoutGrid, List, MapPin } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SourceCredits } from '@/components/source-credits';
import { formatDistance } from '@/features/maps/route-format';
import { visibleCards } from './visible-cards';
import { ImageCredit } from './place-credits';
import { placeLabels } from './place-labels';
import type { PlaceResult } from './places.api';

export function PlaceResults({
  tripId,
  cityId,
  items,
}: {
  tripId?: string;
  cityId: string;
  items: PlaceResult[];
}) {
  const [list, setList] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const withPhotos = visibleCards(items, false, failed);
  const visible = list ? visibleCards(items, true, failed) : withPhotos;
  if (!items.length)
    return (
      <p role="status" className="py-8 text-sm text-muted-foreground">
        Ничего не найдено
      </p>
    );
  return (
    <>
      <div className="my-5 flex items-center justify-between gap-2">
        <p role="status" className="text-xs text-muted-foreground sm:text-sm">
          {list
            ? 'Всего мест · ' + items.length
            : 'С фото · ' + withPhotos.length + ' из ' + items.length}
        </p>
        <div
          role="group"
          aria-label="Вид выдачи"
          className="flex items-center gap-1"
        >
          <Button
            size="icon"
            className="size-11"
            aria-label="Сетка с фото"
            variant={list ? 'ghost' : 'default'}
            aria-pressed={!list}
            onClick={() => setList(false)}
          >
            <LayoutGrid aria-hidden="true" />
          </Button>
          <Button
            className="h-11 px-3 sm:px-5"
            variant={list ? 'default' : 'ghost'}
            aria-pressed={list}
            onClick={() => setList(true)}
          >
            <List aria-hidden="true" />
            Весь список
          </Button>
        </div>
      </div>
      <div
        className={
          list
            ? 'divide-y divide-border'
            : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
        }
      >
        {visible.map((place) => {
          const url = place.image?.url;
          const href = place.id
            ? '/places/' + place.id + (tripId ? '' : '?city=' + cityId)
            : tripId
              ? '/trips/' +
                tripId +
                '/places/' +
                place.providerId +
                '?city=' +
                cityId
              : '/cities/' + cityId + '/places/' + place.providerId;
          return (
            <Link
              key={place.providerId}
              prefetch={false}
              href={href}
              className={`group flex min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring ${list ? 'items-center gap-3 py-4 sm:gap-4' : 'flex-col overflow-hidden rounded-[1.4rem] bg-card shadow-[0_8px_32px_-24px_#222b2640]'}`}
            >
              <div
                className={`relative overflow-hidden bg-secondary ${list ? 'grid h-16 w-18 shrink-0 place-items-center rounded-xl sm:h-24 sm:w-36' : 'aspect-[3/2] sm:aspect-[4/3]'}`}
              >
                {url && !failed.has(url) ? (
                  <Image
                    src={url}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                    onError={() =>
                      setFailed((current) => new Set(current).add(url))
                    }
                  />
                ) : (
                  <MapPin className="text-primary" aria-hidden="true" />
                )}
                {!list && (
                  <span className="absolute bottom-4 left-4 rounded-full bg-background/95 px-3 py-1 text-xs font-semibold text-primary">
                    {placeLabels(place.kinds)[0] ?? 'Место'}
                  </span>
                )}
              </div>
              <div className={list ? 'min-w-0 flex-1' : 'p-5'}>
                <h3 className="font-display text-xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-2xl">
                  {place.name}
                </h3>
                {place.distanceMeters !== null && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {formatDistance(place.distanceMeters)} от центра
                  </p>
                )}
              </div>
              {list && (
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary"
                />
              )}
            </Link>
          );
        })}
      </div>
      {!visible.length && (
        <Button
          className="h-auto min-h-12 max-w-full px-3 py-2"
          variant="ghost"
          onClick={() => setList(true)}
        >
          Показать места без фотографий
        </Button>
      )}
      {!!withPhotos.length && (
        <SourceCredits>
          <p>
            Фотографии ·{' '}
            <a
              href="https://commons.wikimedia.org/"
              target="_blank"
              rel="noreferrer"
            >
              Wikimedia Commons
            </a>{' '}
            ·{' '}
            <a
              href="https://www.wikidata.org/"
              target="_blank"
              rel="noreferrer"
            >
              Wikidata
            </a>
          </p>
          {withPhotos.map(
            (place) =>
              place.image && (
                <ImageCredit
                  key={place.providerId}
                  label={place.name}
                  image={place.image}
                />
              ),
          )}
        </SourceCredits>
      )}
    </>
  );
}
