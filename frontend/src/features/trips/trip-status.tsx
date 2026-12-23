import { tripStatus } from './trip-filters';
import type { Trip } from './trips.api';

const statuses = {
  active: { label: 'В пути', color: 'bg-primary text-white' },
  upcoming: { label: 'Предстоит', color: 'bg-[#fff1da] text-foreground' },
  past: { label: 'Завершено', color: 'bg-background text-foreground' },
};
export function TripStatusBadge({
  trip,
  today,
}: {
  trip: Trip;
  today: string;
}) {
  const status = statuses[tripStatus(trip.startDate, trip.endDate, today)];
  return (
    <span
      className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${status.color}`}
    >
      {status.label}
    </span>
  );
}
