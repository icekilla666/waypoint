import type { ReactNode } from 'react';
import { SourceCredits } from '@/components/source-credits';
import type { Place } from './places.api';

export function PlaceCredits({
  place,
  articleSource,
}: {
  place: Place;
  articleSource?: string;
}) {
  const textSource = articleSource ?? place.descriptionUrl;
  return (
    <SourceCredits>
      <p>
        Данные ·{' '}
        <a href={place.sourceUrl} target="_blank" rel="noreferrer">
          OpenTripMap
        </a>{' '}
        ·{' '}
        <a
          href="https://opendatacommons.org/licenses/odbl/1-0/"
          target="_blank"
          rel="noreferrer"
        >
          ODbL
        </a>
      </p>
      {textSource && (
        <p>
          Текст ·{' '}
          <a href={textSource} target="_blank" rel="noreferrer">
            Источник
          </a>
          {textSource.includes('.wikipedia.org/') && (
            <>
              {' '}
              ·{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY-SA 4.0
              </a>
            </>
          )}
        </p>
      )}
      {place.image && <ImageCredit image={place.image} />}
    </SourceCredits>
  );
}

export function ImageCredit({
  image,
  label = 'Фото',
}: {
  image: NonNullable<Place['image']>;
  label?: ReactNode;
}) {
  return (
    <p>
      {label}
      {image.author ? ` · ${image.author}` : ''} ·{' '}
      <a href={image.sourceUrl} target="_blank" rel="noreferrer">
        Источник
      </a>
      {image.license && image.licenseUrl && (
        <>
          {' '}
          ·{' '}
          <a href={image.licenseUrl} target="_blank" rel="noreferrer">
            {image.license}
          </a>
        </>
      )}
    </p>
  );
}
