'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { canEditTrip } from '@/features/trips/trip-role';
import { formatMoney } from '@/lib/money';
import { getBudget } from './budget.api';
import { expenseCategories } from './expenses.api';

const BudgetChart = dynamic(
  () => import('./budget-chart').then((module) => module.BudgetChart),
  {
    ssr: false,
    loading: () => (
      <p role="status" className="py-10 text-sm text-muted-foreground">
        Загружаем диаграмму
      </p>
    ),
  },
);

export function BudgetView({ id }: { id: string }) {
  const query = useQuery({
    queryKey: tripKeys.budget(id),
    queryFn: ({ signal }) => getBudget(id, signal),
    retry: false,
  });
  useTripAuthError(query.error);
  if (query.isPending)
    return (
      <p
        role="status"
        className="mx-auto flex max-w-5xl items-center gap-2 px-6 py-12 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        Загружаем статистику бюджета
      </p>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-3xl">Не удалось открыть статистику</h1>
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => void query.refetch()}>Повторить</Button>
          <Button asChild variant="ghost">
            <Link href="/trips">Мои путешествия</Link>
          </Button>
        </div>
      </section>
    );
  const summary = query.data;
  const money = (value: string | null) =>
    value === null ? 'Не внесён' : formatMoney(value, summary.currency);
  const overBudget = summary.remainingActual?.startsWith('-') ?? false;
  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-12">
      <Link
        href={`/trips/${id}/expenses`}
        className="mb-3 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />К расходам
      </Link>
      <p className="mb-3 break-words text-xs font-semibold text-primary">
        {summary.title}
      </p>
      <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
        Статистика бюджета
      </h1>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link href={`/trips/${id}/expenses`}>
            <Wallet aria-hidden="true" />
            {canEditTrip(summary.role) ? 'Внести расходы' : 'Список расходов'}
          </Link>
        </Button>
        {canEditTrip(summary.role) && (
          <Button asChild variant="ghost">
            <Link href={`/trips/${id}/edit`}>
              <Pencil aria-hidden="true" />
              Изменить бюджет
            </Link>
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw
            aria-hidden="true"
            className={
              query.isFetching ? 'animate-spin motion-reduce:animate-none' : ''
            }
          />
          Обновить
        </Button>
      </div>
      {query.isFetching && (
        <p role="status" className="mt-4 text-xs text-muted-foreground">
          Обновляем статистику
        </p>
      )}
      <p className="mt-6 max-w-2xl text-sm leading-7 text-muted-foreground">
        Учитываются только внесённые суммы, записи без суммы не включаются в
        итог, все значения в {summary.currency}
      </p>
      <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <dt className="text-xs text-muted-foreground">Бюджет путешествия</dt>
          <dd className="mt-2 text-xl font-bold wrap-anywhere sm:text-2xl">
            {summary.budget === null
              ? 'Не указан'
              : formatMoney(summary.budget, summary.currency)}
          </dd>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            {summary.total} записей расходов
          </p>
        </div>
        <div
          className={`min-w-0 rounded-2xl border bg-card p-4 sm:p-6 ${overBudget ? 'border-destructive/30' : 'border-border'}`}
        >
          <dt className="text-xs text-muted-foreground">Остаток по факту</dt>
          <dd
            className={`mt-2 text-xl font-bold wrap-anywhere sm:text-2xl ${overBudget ? 'text-destructive' : 'text-primary'}`}
          >
            {summary.remainingActual === null
              ? 'Нет данных'
              : formatMoney(summary.remainingActual, summary.currency)}
          </dd>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            {summary.budget === null
              ? 'Сначала укажите бюджет путешествия'
              : summary.actualKnown === 0
                ? 'Пока нет фактических сумм'
                : overBudget
                  ? 'Бюджет превышен по внесённым фактическим тратам'
                  : 'После внесённых фактических трат'}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <dt className="text-xs text-muted-foreground">Планируемые расходы</dt>
          <dd className="mt-2 text-xl font-bold wrap-anywhere sm:text-2xl">
            {money(summary.plannedTotal)}
          </dd>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            Суммы есть у {summary.plannedKnown} из {summary.total} записей
          </p>
          {summary.remainingPlanned !== null && (
            <p
              className={`mt-2 wrap-anywhere text-xs leading-6 ${summary.remainingPlanned.startsWith('-') ? 'text-destructive' : 'text-primary'}`}
            >
              Остаток по плану ·{' '}
              {formatMoney(summary.remainingPlanned, summary.currency)}
            </p>
          )}
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <dt className="text-xs text-muted-foreground">Фактические расходы</dt>
          <dd className="mt-2 text-xl font-bold wrap-anywhere sm:text-2xl">
            {money(summary.actualTotal)}
          </dd>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">
            Суммы есть у {summary.actualKnown} из {summary.total} записей
          </p>
        </div>
      </dl>
      {summary.total === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <h2 className="font-display text-2xl">
            Статистика появится вместе с расходами
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Добавьте планируемую или фактическую трату
          </p>
        </div>
      ) : (
        <>
          <section
            aria-labelledby="budget-categories-title"
            className="mt-6 min-w-0 rounded-2xl bg-card p-4 sm:p-8"
          >
            <h2
              id="budget-categories-title"
              className="mb-6 font-display text-2xl"
            >
              План и факт по категориям
            </h2>
            <BudgetChart summary={summary} />
          </section>
          <div className="mt-6 rounded-2xl bg-card">
            <table className="block w-full text-left text-sm md:table md:table-fixed">
              <caption className="block px-4 py-4 text-left font-bold md:table-caption md:px-5">
                Внесённые суммы по категориям
              </caption>
              <thead className="border-y border-border bg-secondary/40 max-md:sr-only">
                <tr>
                  <th scope="col" className="px-5 py-3">
                    Категория
                  </th>
                  <th scope="col" className="px-5 py-3">
                    План
                  </th>
                  <th scope="col" className="px-5 py-3">
                    Факт
                  </th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-border md:table-row-group">
                {summary.categories.map((category) => (
                  <tr
                    key={category.category}
                    className="block p-4 first:border-t md:table-row md:p-0 md:first:border-t-0"
                  >
                    <th
                      scope="row"
                      className="mb-3 block font-bold text-primary md:table-cell md:px-5 md:py-4 md:text-foreground"
                    >
                      {expenseCategories[category.category]}
                    </th>
                    {(
                      [
                        ['План', category.plannedTotal, category.plannedKnown],
                        ['Факт', category.actualTotal, category.actualKnown],
                      ] as const
                    ).map(([label, amount, known]) => (
                      <td
                        key={label}
                        className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 md:table-cell md:px-5 md:py-4"
                      >
                        <span
                          className="text-muted-foreground md:hidden"
                          aria-hidden="true"
                        >
                          {label}
                        </span>
                        <p className="text-right font-semibold tabular-nums wrap-anywhere md:text-left">
                          {money(amount)}
                        </p>
                        <p className="col-span-2 text-right text-xs text-muted-foreground md:mt-1 md:text-left">
                          Внесено {known} из {category.count}
                        </p>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
