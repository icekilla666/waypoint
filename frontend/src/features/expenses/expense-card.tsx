'use client';

import { Pencil, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { formatTripDate } from '@/features/trips/trip.format';
import { formatMoney } from '@/lib/money';
import { expenseCategories, type Expense } from './expenses.api';

export function ExpenseCard({
  readOnly,
  expense,
  currency,
  disabled,
  pending,
  deleting,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  readOnly: boolean;
  expense: Expense;
  currency: string;
  disabled: boolean;
  pending: boolean;
  deleting: boolean;
  onEdit: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-semibold text-primary">
            {expenseCategories[expense.category]}
          </span>
          <h2 className="mt-3 break-words text-base font-bold">
            {expense.title}
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            {expense.date === null
              ? 'Дата не указана'
              : formatTripDate(expense.date)}
          </p>
        </div>
        {!readOnly && (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              disabled={disabled}
              aria-label={`Изменить расход ${expense.title}`}
              onClick={onEdit}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              disabled={disabled}
              aria-label={`Удалить расход ${expense.title}`}
              onClick={onAskDelete}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
      <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">План</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-bold">
            {expense.plannedAmount === null
              ? 'Не указан'
              : formatMoney(expense.plannedAmount, currency)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Факт</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-bold">
            {expense.actualAmount === null
              ? 'Не внесён'
              : formatMoney(expense.actualAmount, currency)}
          </dd>
        </div>
      </dl>
      {expense.notes && (
        <p className="mt-4 whitespace-pre-wrap break-words text-xs leading-6 text-muted-foreground">
          {expense.notes}
        </p>
      )}
      {deleting && !readOnly && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="text-xs leading-6">
            Удалить расход и заметку без возможности восстановления
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="ghost" disabled={pending} onClick={onCancelDelete}>
              Отмена
            </Button>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={pending}
              onClick={onDelete}
            >
              {pending ? 'Удаляем' : 'Удалить расход'}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
