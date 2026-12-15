import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { AppShell } from '@/components/app-shell';
import { TripForm } from '@/features/trips/trip-form';

export const metadata: Metadata = { title: 'Новое путешествие | Waypoint' };
export default function NewTripPage() {
  return (
    <AppShell>
      <section className="mx-auto max-w-5xl px-6 py-12 sm:py-18">
        <Link
          href="/trips"
          className="mb-7 inline-flex items-center gap-2 rounded text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Мои путешествия
        </Link>
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
          Начало нового пути
        </p>
        <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
          Новое путешествие
        </h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          Соберите города, выберите даты и задайте ориентир по бюджету
        </p>
        <div className="mt-9 max-w-2xl rounded-2xl border border-border bg-card p-5 sm:p-8">
          <TripForm />
        </div>
      </section>
    </AppShell>
  );
}
