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
      {place.image && (
        <p>
          Фото{place.image.author ? ` · ${place.image.author}` : ''} ·{' '}
          <a href={place.image.sourceUrl} target="_blank" rel="noreferrer">
            Источник
          </a>
          {place.image.license && place.image.licenseUrl && (
            <>
              {' '}
              ·{' '}
              <a href={place.image.licenseUrl} target="_blank" rel="noreferrer">
                {place.image.license}
              </a>
            </>
          )}
        </p>
      )}
    </SourceCredits>
  );
}
