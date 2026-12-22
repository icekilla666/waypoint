import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { notFound } from 'next/navigation';

import { AppShell } from '@/components/app-shell';
import { destinationId } from '@/features/cities/destinations.api';
import { TripForm, TripFromCity } from '@/features/trips/trip-form';

export const metadata: Metadata = { title: 'Новое путешествие | Waypoint' };
export default async function NewTripPage({
  searchParams,
}: PageProps<'/trips/new'>) {
  const { city } = await searchParams;
  const id = destinationId.optional().safeParse(city);
  if (!id.success) notFound();
  const cityId = id.data;
  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-6 py-12 sm:py-18">
        <Link
          href={cityId ? '/cities/' + cityId : '/trips'}
          className="mb-7 inline-flex items-center gap-2 rounded text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {cityId ? 'К городу' : 'Мои путешествия'}
        </Link>
        <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
          Новое путешествие
        </h1>
        <div className="mt-9 max-w-2xl rounded-2xl border border-border bg-card p-5 sm:p-8">
          {cityId ? (
            <TripFromCity key={cityId} cityId={cityId} />
          ) : (
            <TripForm />
          )}
        </div>
      </section>
    </AppShell>
  );
}
