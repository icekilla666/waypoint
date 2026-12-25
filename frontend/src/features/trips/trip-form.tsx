'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  LoaderCircle,
  MapPin,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CitySearch } from '@/features/cities/city-search';
import { getDestination } from '@/features/cities/destinations.api';
import type { City } from '@/features/cities/cities.api';
import {
  createTrip,
  TripError,
  tripKeys,
  updateTrip,
  type Trip,
} from './trips.api';
import { tripFormSchema, type TripFormValues } from './trip.schema';
import { useTripAuthError } from './use-trip-auth-error';

export function TripFromCity({ cityId }: { cityId: string }) {
  const city = useQuery({
    queryKey: ['destination', cityId],
    queryFn: ({ signal }) => getDestination(cityId, signal),
    staleTime: 600000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  useTripAuthError(city.error);
  if (city.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Загружаем город
      </p>
    );
  if (!city.data)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        {city.error.message}
        <Button variant="ghost" onClick={() => void city.refetch()}>
          Повторить
        </Button>
      </div>
    );
  return <TripForm initialCity={city.data} />;
}

export function TripForm({
  trip,
  initialCity,
  onReload,
}: {
  trip?: Trip;
  initialCity?: City;
  onReload?: () => void;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [cities, setCities] = useState<City[]>(
    trip?.cities ?? (initialCity ? [initialCity] : []),
  );
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<TripFormValues>({
    resolver: zodResolver(tripFormSchema),
    defaultValues: {
      title: trip?.title ?? '',
      startDate: trip?.startDate ?? '',
      endDate: trip?.endDate ?? '',
      currency: trip?.currency ?? 'RUB',
      budget: trip?.budget ?? '',
      cityIds: cities.map((city) => city.id),
    },
  });
  const mutation = useMutation({
    mutationFn: (values: TripFormValues) =>
      trip ? updateTrip(trip, values) : createTrip(values),
    retry: false,
    async onSuccess(trip) {
      await client.invalidateQueries({ queryKey: tripKeys.all });
      client.setQueryData(tripKeys.detail(trip.id), trip);
      router.replace(`/trips/${trip.id}`);
    },
  });
  useTripAuthError(mutation.error);

  function changeCities(next: City[]) {
    setCities(next);
    setValue(
      'cityIds',
      next.map((city) => city.id),
      { shouldDirty: true, shouldValidate: true },
    );
  }
  function select(city: City) {
    if (cities.some((item) => item.id === city.id)) return;
    if (cities.length >= 20) {
      setError('cityIds', { message: 'Можно добавить до 20 городов' });
      return;
    }
    changeCities([...cities, city]);
  }
  function move(index: number, direction: number) {
    const next = [...cities];
    const target = index + direction;
    const city = next[index];
    if (!city || target < 0 || target >= next.length) return;
    next.splice(index, 1);
    next.splice(target, 0, city);
    changeCities(next);
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      aria-busy={mutation.isPending}
    >
      <fieldset
        disabled={mutation.isPending || mutation.isSuccess}
        className="min-w-0 space-y-6 sm:space-y-7"
      >
        <div className="space-y-2">
          <label htmlFor="trip-title" className="text-xs font-semibold">
            Название путешествия
          </label>
          <Input
            id="trip-title"
            placeholder="Дайте вашим планам имя"
            maxLength={120}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'trip-title-error' : undefined}
            {...register('title')}
          />
          {errors.title && (
            <p
              id="trip-title-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {errors.title.message}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="trip-start" className="text-xs font-semibold">
              Начало
            </label>
            <Input
              id="trip-start"
              type="date"
              aria-invalid={Boolean(errors.startDate)}
              aria-describedby={
                errors.startDate ? 'trip-start-error' : undefined
              }
              {...register('startDate')}
            />
            {errors.startDate && (
              <p
                id="trip-start-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.startDate.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="trip-end" className="text-xs font-semibold">
              Окончание
            </label>
            <Input
              id="trip-end"
              type="date"
              aria-invalid={Boolean(errors.endDate)}
              aria-describedby={errors.endDate ? 'trip-end-error' : undefined}
              {...register('endDate')}
            />
            {errors.endDate && (
              <p
                id="trip-end-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.endDate.message}
              </p>
            )}
          </div>
        </div>
        <section
          aria-labelledby="trip-cities-title"
          className="space-y-4 border-y border-border py-6"
        >
          <div>
            <h2 id="trip-cities-title" className="text-sm font-bold">
              Города путешествия
            </h2>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Выберите до 20 городов и расположите их в порядке посещения
            </p>
          </div>
          {cities.length > 0 && (
            <ol
              aria-label="Выбранные города"
              className="divide-y divide-border rounded-xl border border-border"
            >
              {cities.map((city, index) => (
                <li
                  key={city.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold">
                      {city.name}
                    </p>
                    <p className="mt-0.5 text-xs wrap-anywhere text-muted-foreground">
                      {[city.region, city.country].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <div className="col-start-2 flex items-center justify-end gap-1 sm:col-start-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      disabled={index === 0}
                      aria-label={`Переместить ${city.name} выше`}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      disabled={index === cities.length - 1}
                      aria-label={`Переместить ${city.name} ниже`}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={`Убрать ${city.name}`}
                      onClick={() =>
                        changeCities(
                          cities.filter((item) => item.id !== city.id),
                        )
                      }
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <CitySearch
            onSelect={select}
            selectedIds={cities.map((city) => city.id)}
          />
          {errors.cityIds && (
            <p
              role="alert"
              className="flex items-center gap-2 text-xs text-destructive"
            >
              <MapPin className="size-3.5" aria-hidden="true" />
              {errors.cityIds.message}
            </p>
          )}
        </section>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <div className="space-y-2">
            <label htmlFor="trip-budget" className="text-xs font-semibold">
              Общий бюджет
            </label>
            <Input
              id="trip-budget"
              inputMode="decimal"
              placeholder="Необязательно"
              maxLength={32}
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={
                errors.budget ? 'trip-budget-error' : 'trip-budget-hint'
              }
              {...register('budget')}
            />
            {errors.budget ? (
              <p
                id="trip-budget-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.budget.message}
              </p>
            ) : (
              <p
                id="trip-budget-hint"
                className="text-[11px] text-muted-foreground"
              >
                Оставьте пустым, если ещё не определились с суммой
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="trip-currency" className="text-xs font-semibold">
              Валюта
            </label>
            <select
              id="trip-currency"
              className="h-12 w-full min-w-0 rounded-xl border border-border bg-card px-3.5 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-ring"
              {...register('currency')}
            >
              <option value="RUB">Рубли · RUB</option>
              <option value="USD">Доллары · USD</option>
              <option value="EUR">Евро · EUR</option>
            </select>
          </div>
        </div>
        {mutation.error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/5 px-4 py-3 text-xs leading-5 text-destructive"
          >
            {mutation.error.message}
          </p>
        )}
        {mutation.error instanceof TripError &&
          mutation.error.status === 409 &&
          onReload && (
            <div className="space-y-2">
              <p className="text-xs leading-5 text-muted-foreground">
                При загрузке актуальных данных несохранённые правки будут
                сброшены
              </p>
              <Button variant="ghost" onClick={onReload}>
                Загрузить актуальные данные
              </Button>
            </div>
          )}
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          <Button type="submit" className="px-3 sm:px-5">
            {mutation.isPending || mutation.isSuccess ? (
              <>
                <LoaderCircle
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Сохраняем
              </>
            ) : (
              <>
                {trip ? 'Сохранить изменения' : 'Создать путешествие'}
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={() => router.push(trip ? `/trips/${trip.id}` : '/trips')}
          >
            Отмена
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
