'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, LoaderCircle, MapPin, Plus, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CitySearchError, searchCities, type City } from './cities.api';

export function CitySearch({
  onSelect,
  selectedIds = [],
}: {
  onSelect?: (city: City) => void;
  selectedIds?: string[];
}) {
  const id = useId();
  const router = useRouter();
  const client = useQueryClient();
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');
  const normalized = text.trim().replace(/\s+/g, ' ');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(normalized), 350);
    return () => clearTimeout(timer);
  }, [normalized]);
  const query = useQuery({
    queryKey: ['cities', debounced.toLowerCase()],
    queryFn: ({ signal }) => searchCities(debounced, signal),
    enabled: debounced.length >= 2,
    staleTime: 10 * 60_000,
    retry: false,
  });
  const unauthorized =
    query.error instanceof CitySearchError && query.error.status === 401;
  useEffect(() => {
    if (unauthorized) {
      client.clear();
      router.replace('/login');
    }
  }, [unauthorized, client, router]);
  const waiting = normalized !== debounced || query.isFetching;

  return (
    <div className="space-y-4">
      <label htmlFor={id} className="text-xs font-semibold">
        Название города
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-4 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={id}
          type="search"
          autoComplete="off"
          placeholder="Начните вводить название"
          maxLength={100}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="pl-11"
          aria-describedby={`${id}-hint`}
        />
      </div>
      <p id={`${id}-hint`} className="text-xs leading-5 text-muted-foreground">
        Введите не менее двух символов — найдём города и населённые пункты
      </p>
      {normalized.length >= 2 &&
        (waiting ? (
          <p
            role="status"
            className="flex items-center gap-2 py-4 text-xs text-muted-foreground"
          >
            <LoaderCircle
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Ищем города
          </p>
        ) : query.isError ? (
          <div
            role="alert"
            className="rounded-xl bg-destructive/5 p-4 text-xs text-destructive"
          >
            <p>
              {query.error instanceof CitySearchError
                ? query.error.message
                : 'Не удалось получить результаты поиска'}
            </p>
            <Button
              variant="ghost"
              className="mt-3 h-9 px-3"
              onClick={() => void query.refetch()}
            >
              Попробовать ещё раз
            </Button>
          </div>
        ) : (
          query.data && (
            <div>
              <p role="status" className="mb-3 text-xs text-muted-foreground">
                {query.data.length
                  ? `Результатов: ${query.data.length}`
                  : 'Ничего не найдено — попробуйте уточнить название'}
              </p>
              <ul
                aria-label="Результаты поиска"
                className="divide-y divide-border rounded-xl border border-border bg-card"
              >
                {query.data.map((city) => (
                  <li key={city.id} className="flex items-center gap-3 p-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-bold">
                        {city.name}
                      </p>
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        {[city.region, city.country]
                          .filter(Boolean)
                          .join(', ') || 'Страна не указана'}
                      </p>
                    </div>
                    {onSelect && (
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={selectedIds.includes(city.id)}
                        aria-label={
                          selectedIds.includes(city.id)
                            ? `${city.name} уже добавлен`
                            : `Добавить ${city.name}`
                        }
                        onClick={() => onSelect(city)}
                      >
                        {selectedIds.includes(city.id) ? (
                          <Check aria-hidden="true" />
                        ) : (
                          <Plus aria-hidden="true" />
                        )}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )
        ))}
      <p className="pt-2 text-[10px] leading-5 text-muted-foreground">
        Данные{' '}
        <a
          href="https://www.geoapify.com/"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          Geoapify
        </a>{' '}
        и{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          © OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}
