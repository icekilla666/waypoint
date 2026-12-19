import { formatDistance, formatDuration } from './route-format';

export type RouteLegSummary = {
  id: string;
  from: string;
  to: string;
  distanceMeters: number;
  durationSeconds: number;
};

export function RouteSummary({
  distanceMeters,
  durationSeconds,
  legs,
}: {
  distanceMeters: number;
  durationSeconds: number;
  legs: RouteLegSummary[];
}) {
  return (
    <div aria-live="polite" className="mt-5 border-t border-border pt-5">
      <dl className="space-y-3">
        <div>
          <dt className="text-[11px] text-muted-foreground">Расстояние</dt>
          <dd className="mt-1 text-xl font-bold text-primary">
            {formatDistance(distanceMeters)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Время в пути</dt>
          <dd className="mt-1 text-xl font-bold text-primary">
            {formatDuration(durationSeconds)}
          </dd>
        </div>
      </dl>
      <ol className="mt-5 space-y-4 border-t border-border pt-4">
        {legs.map((leg) => (
          <li key={leg.id}>
            <p className="break-words text-xs font-semibold">
              {leg.from} → {leg.to}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {formatDistance(leg.distanceMeters)} ·{' '}
              {formatDuration(leg.durationSeconds)}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-[11px] leading-5 text-muted-foreground">
        Время в пути — оценка Geoapify без учёта ваших остановок
      </p>
    </div>
  );
}
