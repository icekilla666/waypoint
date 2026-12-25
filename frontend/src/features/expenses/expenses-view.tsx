'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  ChartNoAxesCombined,
  LoaderCircle,
  Plus,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { formatTripBudget } from '@/features/trips/trip.format';
import { tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { canEditTrip } from '@/features/trips/trip-role';
import { ExpenseCard } from './expense-card';
import { ExpenseForm } from './expense-form';
import {
  changeExpense,
  listExpenses,
  type Expense,
  type ExpenseCommand,
} from './expenses.api';

export function ExpensesView({ id }: { id: string }) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{
    expense?: Expense;
    version: string;
  } | null>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (editor) {
      formHeading.current?.focus({ preventScroll: true });
      formHeading.current?.scrollIntoView({ block: 'start' });
    }
  }, [editor]);
  const [deleting, setDeleting] = useState<{
    id: string;
    version: string;
  } | null>(null);
  const query = useQuery({
    queryKey: tripKeys.expenses(id, page),
    queryFn: ({ signal }) => listExpenses(id, page, signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const mutation = useMutation({
    mutationFn: ({
      command,
      version,
    }: {
      command: ExpenseCommand;
      version: string;
    }) => changeExpense({ id, updatedAt: version }, command),
    retry: false,
    async onSuccess() {
      await client.cancelQueries({ queryKey: tripKeys.all });
      setEditor(null);
      setDeleting(null);
      setPage(1);
      await client.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
  useTripAuthError(query.error ?? mutation.error);
  function reload() {
    setEditor(null);
    setDeleting(null);
    mutation.reset();
    void query.refetch();
  }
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
        Загружаем расходы
      </p>
    );
  if (query.isError)
    return (
      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="font-display text-3xl">Не удалось открыть расходы</h1>
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={reload}>Повторить</Button>
          <Button asChild variant="ghost">
            <Link href="/trips">Мои путешествия</Link>
          </Button>
        </div>
      </section>
    );
  const trip = query.data;
  const readOnly = !canEditTrip(trip.role);
  const busy = mutation.isPending || query.isFetching;
  function open(expense?: Expense) {
    mutation.reset();
    setDeleting(null);
    setEditor({ expense, version: trip.updatedAt });
  }
  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-12">
      <Link
        href={`/trips/${id}`}
        className="mb-3 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />К путешествию
      </Link>
      <p className="mb-3 break-words text-xs font-semibold text-primary">
        {trip.title}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
          Расходы
        </h1>
        {!readOnly && (
          <Button
            disabled={busy || Boolean(editor) || trip.total >= 1000}
            onClick={() => open()}
          >
            <Plus aria-hidden="true" />
            Добавить расход
          </Button>
        )}
      </div>
      <Button asChild variant="ghost" className="mt-5">
        <Link href={`/trips/${id}/budget`}>
          <ChartNoAxesCombined aria-hidden="true" />
          Статистика бюджета
        </Link>
      </Button>
      <div className="mt-5 flex items-start gap-3 rounded-2xl bg-card p-4 sm:p-5">
        <Wallet
          className="mt-1 size-5 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Бюджет путешествия</p>
          <p className="mt-2 wrap-anywhere text-xl font-bold">
            {formatTripBudget(trip.budget, trip.currency)}
          </p>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            Все расходы в {trip.currency}, суммы вносите самостоятельно
          </p>
        </div>
      </div>
      {readOnly && (
        <p className="mt-5 text-xs text-muted-foreground">
          Расходы доступны только для просмотра
        </p>
      )}
      {editor && !readOnly && (
        <section
          aria-labelledby="expense-form-heading"
          className="mt-5 rounded-2xl bg-card p-4 sm:p-8"
        >
          <h2
            id="expense-form-heading"
            ref={formHeading}
            tabIndex={-1}
            className="mb-5 scroll-mt-8 font-display text-2xl"
          >
            {editor.expense ? 'Изменить расход' : 'Новый расход'}
          </h2>
          <ExpenseForm
            key={editor.expense?.id ?? 'new'}
            expense={editor.expense}
            currency={trip.currency}
            pending={busy}
            error={mutation.error}
            onClose={() => setEditor(null)}
            onReload={reload}
            onSubmit={(input) =>
              mutation.mutate({
                command: editor.expense
                  ? { type: 'update', id: editor.expense.id, input }
                  : { type: 'create', input },
                version: editor.version,
              })
            }
          />
        </section>
      )}
      {mutation.error && !editor && (
        <div className="mt-6 space-y-3 rounded-xl bg-destructive/5 p-4">
          <p role="alert" className="text-xs leading-6 text-destructive">
            {mutation.error.message}
          </p>
          <Button variant="ghost" onClick={reload}>
            Обновить расходы
          </Button>
        </div>
      )}
      {mutation.isSuccess && (
        <p role="status" className="mt-5 text-xs text-primary">
          {mutation.variables.command.type === 'delete'
            ? 'Расход удалён'
            : 'Расход сохранён'}
        </p>
      )}
      {busy && (
        <p role="status" className="mt-5 text-xs text-muted-foreground">
          Обновляем расходы
        </p>
      )}
      {trip.total >= 1000 && (
        <p className="mt-5 text-xs text-muted-foreground">
          Добавлено 1000 расходов — достигнут лимит путешествия
        </p>
      )}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <p>Записей · {trip.total}</p>
        <p>Сначала последние добавленные</p>
      </div>
      {trip.items.length ? (
        <ul className="mt-4 space-y-4">
          {trip.items.map((expense) => (
            <ExpenseCard
              readOnly={readOnly}
              key={expense.id}
              expense={expense}
              currency={trip.currency}
              disabled={busy || Boolean(editor)}
              pending={busy}
              deleting={deleting?.id === expense.id}
              onEdit={() => open(expense)}
              onAskDelete={() => {
                mutation.reset();
                setDeleting({ id: expense.id, version: trip.updatedAt });
              }}
              onCancelDelete={() => setDeleting(null)}
              onDelete={() => {
                if (deleting)
                  mutation.mutate({
                    command: { type: 'delete', id: expense.id },
                    version: deleting.version,
                  });
              }}
            />
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <h2 className="font-display text-2xl">
            {trip.total === 0
              ? 'Пока нет расходов'
              : 'На этой странице нет записей'}
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {trip.total === 0
              ? 'Добавьте первую планируемую или фактическую трату'
              : 'Вернитесь на предыдущую страницу'}
          </p>
        </div>
      )}
      {(page > 1 || trip.total > trip.pageSize) && (
        <nav
          aria-label="Страницы расходов"
          className="mt-6 flex items-center justify-between gap-1"
        >
          <Button
            variant="ghost"
            className="px-2 sm:px-5"
            disabled={busy || Boolean(editor) || page === 1}
            onClick={() => {
              setDeleting(null);
              mutation.reset();
              setPage(page - 1);
            }}
          >
            <ArrowLeft aria-hidden="true" />
            Назад
          </Button>
          <span className="text-xs text-muted-foreground">
            <span className="sr-only sm:not-sr-only">Страница </span>
            {page} из {Math.max(1, Math.ceil(trip.total / trip.pageSize))}
          </span>
          <Button
            variant="ghost"
            className="px-2 sm:px-5"
            disabled={
              busy || Boolean(editor) || page * trip.pageSize >= trip.total
            }
            onClick={() => {
              setDeleting(null);
              mutation.reset();
              setPage(page + 1);
            }}
          >
            Далее
            <ArrowRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </section>
  );
}
