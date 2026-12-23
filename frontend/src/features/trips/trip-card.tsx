import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';

import { TravelCover } from '@/components/travel-cover';
import { dateRange } from './trip-dates';
import { tripStatus } from './trip-filters';
import { formatTripBudget } from './trip.format';
import type { TripSummary } from './trips.api';

const statuses = {
  active: { label: 'В пути', color: 'bg-primary text-white' },
  upcoming: { label: 'Предстоит', color: 'bg-[#fff1da] text-foreground' },
  past: { label: 'Завершено', color: 'bg-background text-foreground' },
};
const roles = { OWNER: 'Владелец', EDITOR: 'Редактор', VIEWER: 'Наблюдатель' };

export function TripCard({
  trip,
  today,
  wide,
}: {
  trip: TripSummary;
  today: string;
  wide: boolean;
}) {
  const status = statuses[tripStatus(trip.startDate, trip.endDate, today)];
  return (
    <Link
      href={'/trips/' + trip.id}
      prefetch={false}
      className="group flex min-w-0 flex-col overflow-hidden rounded-[1.4rem] bg-card shadow-[0_3px_16px_#222b260a] transition-shadow hover:shadow-[0_8px_24px_#222b261a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <div
        className={`relative isolate flex flex-col justify-between gap-12 overflow-hidden bg-primary p-5 text-white ${wide ? 'min-h-64 sm:min-h-80 sm:p-9' : 'min-h-60 sm:p-6'}`}
      >
        <TravelCover key={trip.image?.url} url={trip.image?.url} />
        <div className="relative flex items-center justify-between gap-3">
          <span
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${status.color}`}
          >
            {status.label}
          </span>
          <span className="grid size-9 place-items-center rounded-full bg-background/90 text-primary transition-colors group-hover:bg-white">
            <ArrowUpRight className="size-5" aria-hidden="true" />
          </span>
        </div>
        <div className="relative">
          <h2
            className={`line-clamp-2 font-display text-3xl leading-tight font-bold wrap-anywhere text-shadow-md ${wide ? 'sm:text-5xl' : ''}`}
          >
            {trip.title}
          </h2>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            {dateRange(trip.startDate, trip.endDate)}
          </p>
        </div>
      </div>
      <div
        className={`flex flex-1 flex-col justify-between gap-4 p-5 ${wide ? 'sm:px-9 md:flex-row md:items-center' : 'sm:px-6'}`}
      >
        <p className="flex min-w-0 items-start gap-2 text-sm leading-6 font-bold">
          <MapPin
            className="mt-1 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="line-clamp-2 wrap-anywhere">
            {trip.cities.map((city) => city.name).join(' → ')}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Users aria-hidden="true" className="size-4 text-primary" />
            <span className="sr-only">Участников</span>
            {trip.memberCount} · {roles[trip.role]}
          </span>
          {trip.budget !== null && (
            <span className="inline-flex items-center gap-1.5">
              <Wallet aria-hidden="true" className="size-4 text-primary" />
              <span className="sr-only">Бюджет</span>
              {formatTripBudget(trip.budget, trip.currency)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
