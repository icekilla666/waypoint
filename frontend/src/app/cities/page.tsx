import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { CitySearch } from '@/features/cities/city-search';

export const metadata: Metadata = { title: 'Поиск городов | Waypoint' };

export default function CitiesPage() {
  return (
    <AppShell>
      <section
        className="mx-auto max-w-5xl px-6 py-12 sm:py-18"
        aria-labelledby="cities-title"
      >
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
          Куда отправимся
        </p>
        <h1
          id="cities-title"
          className="font-display text-4xl tracking-tight sm:text-5xl"
        >
          Найдите своё направление
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
          Начните с города, который хочется увидеть — большие путешествия
          складываются из маленьких идей
        </p>
        <div className="mt-9 max-w-2xl rounded-2xl border border-border bg-card p-5 sm:p-8">
          <CitySearch />
        </div>
      </section>
    </AppShell>
  );
}
