import { SourceCredits } from './source-credits';

export function MapDataCredits() {
  return (
    <SourceCredits>
      <p>
        Данные ·{' '}
        <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">
          Geoapify
        </a>{' '}
        ·{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </p>
    </SourceCredits>
  );
}
