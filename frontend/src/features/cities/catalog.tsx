'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Globe2,
  LayoutGrid,
  List,
  Search,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import varenna from '@/assets/varenna.jpg';
import { SourceCredits } from '@/components/source-credits';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { visibleCards } from '@/features/places/visible-cards';
import { ImageCredit } from '@/features/places/place-credits';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { catalogQuery, type CatalogFilters } from './catalog-filters';
import { CityCover } from './city-cover';
import { listDestinations } from './destinations.api';

function CatalogBanner({ filters }: { filters: CatalogFilters }) {
  const router = useRouter();
  const [text, setText] = useState(filters.q);
  const [invalid, setInvalid] = useState(false);
  return (
    <section className="relative isolate overflow-hidden bg-secondary">
      <Image
        src={varenna}
        fill
        preload
        placeholder="blur"
        sizes="100vw"
        alt=""
        className="-z-20 object-cover object-[72%_60%] sm:object-[center_62%]"
      />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#f9f5edf7,#f9f5edcc_38%,transparent_95%)] sm:bg-[linear-gradient(90deg,#f9f5edf7,#f9f5edc7_40%,transparent_80%)]" />
      <div className="mx-auto max-w-[1392px] px-5 pt-10 pb-24 sm:px-8 sm:py-16 lg:py-20">
        <h1 className="max-w-3xl font-display text-[clamp(2rem,8vw,3.8rem)] leading-[1.06] font-bold tracking-[-0.035em] text-[#173629] sm:text-[clamp(2.4rem,4.2vw,3.8rem)]">
          Исследуй направления
        </h1>
        <form
          className="mt-7 max-w-[640px] sm:mt-10"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const q = text.trim().replace(/\s+/g, ' ');
            if (q.length === 1) {
              setInvalid(true);
              return;
            }
            router.push(
              '/cities' + catalogQuery({ ...filters, q, page: 1, country: '' }),
              { scroll: false },
            );
          }}
        >
          <div className="flex items-center gap-2 rounded-full bg-white py-1.5 pr-1.5 pl-4 shadow-[0_8px_40px_-12px_#10251f55] focus-within:ring-2 focus-within:ring-primary sm:gap-4 sm:pl-6">
            <Search
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Название города"
              className="h-11 min-w-0 flex-1 text-base outline-none placeholder:text-muted-foreground"
              maxLength={100}
              value={text}
              placeholder="Город"
              onChange={(event) => {
                setText(event.target.value);
                setInvalid(false);
              }}
              aria-invalid={invalid}
            />
            <Button
              className="h-11 rounded-full px-5 sm:h-12 sm:px-9 sm:text-base"
              type="submit"
            >
              Найти
            </Button>
          </div>
          {invalid && (
            <p
              role="alert"
              className="mt-2 w-fit rounded-xl bg-background px-4 py-2 text-sm text-destructive"
            >
              Введите минимум две буквы
            </p>
          )}
        </form>
      </div>
    </section>
  );
}

export function Catalog({ filters }: { filters: CatalogFilters }) {
  const router = useRouter();
  const { q, country, page, view } = filters;
  const list = view === 'list';
  const query = useQuery({
    queryKey: ['destinations', filters],
    queryFn: ({ signal }) => listDestinations(filters, signal),
    staleTime: q ? 600000 : 60000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  useTripAuthError(query.error);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const cities = visibleCards(query.data?.items ?? [], list, failed);
  const countries = query.data?.countries ?? [];
  const path = (change: Partial<CatalogFilters>) =>
    '/cities' + catalogQuery({ ...filters, ...change });
  const reset = path({ country: '', q: '', page: 1 });
  return (
    <>
      <CatalogBanner filters={filters} />
      <div className="mx-auto max-w-[1392px] px-5 pt-7 pb-14 sm:px-8 sm:pt-9">
        <section aria-label="Города">
          <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 sm:flex sm:justify-between sm:gap-4">
            <div className="contents sm:flex sm:min-w-0 sm:items-center sm:gap-3">
              <label className="flex h-11 min-w-0 items-center gap-2 rounded-full bg-primary pl-3 text-base sm:pl-4 md:text-sm font-bold text-white">
                <Globe2 className="size-5 shrink-0" aria-hidden="true" />
                <Select
                  aria-label="Страна"
                  value={country}
                  wrapperClassName="flex-auto sm:max-w-52"
                  className="h-11 cursor-pointer rounded-full border-0 bg-primary pl-0"
                  onChange={(event) =>
                    router.push(
                      path({ country: event.target.value, page: 1 }),
                      { scroll: false },
                    )
                  }
                >
                  <option value="">Все страны</option>
                  {country && !countries.includes(country) && (
                    <option value={country}>{country}</option>
                  )}
                  {countries.map((item) => (
                    <option value={item} key={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </label>
              {(q || country) && (
                <Link
                  href={reset}
                  scroll={false}
                  className="col-span-2 row-start-2 flex min-h-11 w-fit items-center gap-2 px-2 text-sm font-semibold text-primary hover:underline"
                >
                  <X aria-hidden="true" className="size-4" />
                  Сбросить
                </Link>
              )}
            </div>
            <div
              role="group"
              aria-label="Вид каталога"
              className="col-start-2 row-start-1 flex gap-1"
            >
              {(['grid', 'list'] as const).map((mode) => {
                const Icon = mode === 'grid' ? LayoutGrid : List;
                return (
                  <Button
                    key={mode}
                    variant={mode === view ? 'default' : 'ghost'}
                    size="icon"
                    className="size-11"
                    aria-label={mode === 'grid' ? 'Сетка' : 'Список'}
                    aria-pressed={mode === view}
                    onClick={() =>
                      router.replace(path({ view: mode, page: 1 }), {
                        scroll: false,
                      })
                    }
                  >
                    <Icon aria-hidden="true" />
                  </Button>
                );
              })}
            </div>
          </div>
          <h2 className="mb-5 text-2xl font-extrabold tracking-tight wrap-anywhere sm:text-[27px]">
            {q ? 'Поиск по запросу «' + q + '»' : country || 'Города'}
          </h2>
          {query.isPending ? (
            <div
              role="status"
              aria-label="Загружаем направления"
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-56 rounded-3xl bg-secondary motion-safe:animate-pulse"
                />
              ))}
            </div>
          ) : query.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 py-8 text-sm"
            >
              {query.error.message}
              <Button variant="ghost" onClick={() => void query.refetch()}>
                Повторить
              </Button>
            </div>
          ) : cities.length ? (
            <div
              className={
                list
                  ? 'divide-y divide-border'
                  : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
              }
            >
              {cities.map((city) => {
                const photo = city.image;
                const subtitle = [city.region, city.country]
                  .filter((value) => value && value !== city.name)
                  .join(', ');
                return (
                  <Link
                    key={city.id}
                    prefetch={false}
                    href={'/cities/' + city.id + catalogQuery(filters)}
                    className={`group relative isolate flex min-w-0 gap-3 sm:gap-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring ${list ? 'items-center py-4' : 'min-h-52 items-end overflow-hidden rounded-[1.35rem] bg-primary px-5 pt-16 pb-5 text-white sm:min-h-56 sm:px-6 sm:pb-6 xl:min-h-64'}`}
                  >
                    <div
                      className={
                        list
                          ? 'relative isolate h-16 w-18 shrink-0 overflow-hidden rounded-2xl sm:h-24 sm:w-40'
                          : 'absolute inset-0 -z-10'
                      }
                    >
                      <CityCover
                        key={photo?.url}
                        url={photo?.url}
                        onFailure={(url) =>
                          setFailed((current) => new Set(current).add(url))
                        }
                      />
                      {!list && (
                        <div className="absolute inset-0 bg-linear-to-t from-[#081d16]/95 via-[#081d16]/40 to-transparent" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        className={`font-display leading-tight font-bold tracking-tight wrap-anywhere ${list ? 'text-xl sm:text-2xl' : 'text-[28px] sm:text-3xl'}`}
                      >
                        {city.name}
                      </h3>
                      {subtitle && (
                        <p
                          className={`mt-1.5 text-sm wrap-anywhere ${list ? 'text-muted-foreground' : 'font-medium'}`}
                        >
                          {subtitle}
                        </p>
                      )}
                    </div>
                    <ArrowUpRight
                      aria-hidden="true"
                      className={
                        list
                          ? 'size-5 shrink-0 text-primary'
                          : 'absolute top-5 right-5 size-9 rounded-full bg-black/30 p-2 backdrop-blur-md transition-colors group-hover:bg-primary'
                      }
                    />
                  </Link>
                );
              })}
            </div>
          ) : !list && query.data.total > 0 ? (
            <Button
              asChild
              variant="ghost"
              className="h-auto min-h-12 max-w-full px-3 py-2 text-center"
            >
              <Link scroll={false} href={path({ view: 'list', page: 1 })}>
                Показать города без фотографий
              </Link>
            </Button>
          ) : (
            <p role="status" className="py-10 text-muted-foreground">
              {q || country
                ? 'Ничего не найдено, попробуйте другой запрос'
                : 'Начните с поиска города'}
            </p>
          )}
          {!list &&
            cities.length > 0 &&
            query.data &&
            query.data.total > query.data.illustrated &&
            !query.data.hasMore && (
              <Link
                className="mt-6 inline-flex text-sm font-bold text-primary hover:underline"
                scroll={false}
                href={path({ view: 'list', page })}
              >
                Весь список · {query.data.total}
              </Link>
            )}
          {(page > 1 || query.data?.hasMore) && (
            <nav
              aria-label="Страницы каталога"
              className="mt-7 flex flex-wrap items-center justify-center gap-3"
            >
              {page > 1 && (
                <Button asChild variant="ghost">
                  <Link href={path({ page: page - 1 })}>
                    <ArrowLeft aria-hidden="true" />
                    Назад
                  </Link>
                </Button>
              )}
              <span className="text-sm">{page}</span>
              {query.data?.hasMore && (
                <Button asChild variant="ghost">
                  <Link href={path({ page: page + 1 })}>
                    Далее
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </nav>
          )}
        </section>
        <SourceCredits>
          <p>
            Города ·{' '}
            <a
              href="https://www.geoapify.com/"
              target="_blank"
              rel="noreferrer"
            >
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
          <p>
            Варенна ·{' '}
            <a
              href="https://unsplash.com/photos/colorful-buildings-on-lake-como-shore-Zn2TPX_QupA"
              target="_blank"
              rel="noreferrer"
            >
              David Vives
            </a>{' '}
            ·{' '}
            <a
              href="https://unsplash.com/license"
              target="_blank"
              rel="noreferrer"
            >
              Unsplash License
            </a>
          </p>
          {cities.map((city) => {
            const image = city.image;
            return (
              image && (
                <ImageCredit key={city.id} label={city.name} image={image} />
              )
            );
          })}
        </SourceCredits>
      </div>
    </>
  );
}
