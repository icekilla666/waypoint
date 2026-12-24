import {
  ArrowLeft,
  CalendarDays,
  Compass,
  Map,
  MapPin,
  Pencil,
  Route,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { TravelCover } from '@/components/travel-cover';
import { Button } from '@/components/ui/button';
import { DeleteTrip } from './delete-trip';
import type { TripOverview } from './overview.api';
import { dateRange } from './trip-dates';
import { canEditTrip, roleNames } from './trip-role';
import { TripStatusBadge } from './trip-status';
import { formatTripDuration } from './trip.format';

export function TripHeader({
  trip,
  today,
  date,
  onReload,
}: {
  trip: TripOverview;
  today: string;
  date: string;
  onReload: () => void;
}) {
  const root = '/trips/' + trip.id;
  const links = [
    { href: root + '/plan?date=' + date, icon: Route, label: 'План по дням' },
    { href: root + '/map', icon: Map, label: 'Карта городов' },
    { href: root + '/places', icon: Compass, label: 'Что посмотреть' },
    { href: root + '/expenses', icon: Wallet, label: 'Расходы' },
    { href: root + '/sharing', icon: Users, label: 'Участники' },
  ];
  return (
    <header className="overflow-hidden rounded-[1.5rem] bg-card shadow-[0_3px_16px_#222b260a]">
      <div className="group relative isolate flex min-h-64 flex-col justify-between gap-6 overflow-hidden bg-primary p-4 sm:gap-9 text-white sm:px-9 sm:py-7">
        <TravelCover key={trip.image?.url} url={trip.image?.url} />
        <div className="absolute inset-0 bg-linear-to-r from-[#081d16]/65 via-[#081d16]/20 to-transparent" />
        <div className="relative flex flex-wrap items-center justify-between gap-1 sm:gap-3">
          <Link
            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-black/40 px-2 sm:gap-2 sm:px-3 py-2 text-xs font-bold backdrop-blur-md hover:bg-black/50"
            href="/trips"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Мои путешествия
          </Link>
          <TripStatusBadge trip={trip} today={today} />
        </div>
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0 flex-1 basis-96">
            <h1
              id="trip-title"
              className="font-display text-[clamp(1.875rem,8vw,2.25rem)] leading-tight font-bold wrap-anywhere sm:text-5xl lg:text-6xl"
            >
              {trip.title}
            </h1>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
              <p className="flex items-center gap-2">
                <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                {dateRange(trip.startDate, trip.endDate)} ·{' '}
                {formatTripDuration(trip.startDate, trip.endDate)}
              </p>
              <p className="flex items-center gap-2">
                <Users className="size-4" aria-hidden="true" />
                <span className="sr-only">Участников</span>
                {trip.members.length} · {roleNames[trip.role]}
              </p>
            </div>
            <p className="mt-2 flex items-start gap-2 text-sm font-semibold">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="wrap-anywhere">
                {trip.cities.map((city, index) => (
                  <span key={city.id}>
                    {index > 0 && ' → '}
                    <Link
                      href={'/cities/' + city.id}
                      prefetch={false}
                      title={[city.name, city.region, city.country]
                        .filter(Boolean)
                        .join(', ')}
                      className="underline-offset-4 hover:underline"
                    >
                      {city.name}
                    </Link>
                  </span>
                ))}
              </span>
            </p>
          </div>
          {canEditTrip(trip.role) && (
            <Button
              asChild
              className="h-11 w-full sm:w-auto bg-white text-primary hover:bg-secondary"
            >
              <Link href={root + '/edit'}>
                <Pencil aria-hidden="true" />
                Изменить поездку
              </Link>
            </Button>
          )}
        </div>
      </div>
      <nav
        aria-label="Разделы путешествия"
        className="grid grid-cols-2 gap-1 p-2 sm:flex sm:flex-wrap sm:gap-2 sm:px-5"
      >
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="flex min-h-12 items-center gap-1.5 rounded-xl px-1.5 text-xs font-bold transition-colors hover:bg-secondary hover:text-primary sm:px-4 sm:text-sm"
          >
            <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            {label}
          </Link>
        ))}
        {trip.role === 'OWNER' && (
          <div className="sm:ml-auto">
            <DeleteTrip trip={trip} onReload={onReload} />
          </div>
        )}
      </nav>
    </header>
  );
}
