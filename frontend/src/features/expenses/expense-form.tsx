'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TripError } from '@/features/trips/trips.api';
import {
  expenseCategories,
  expenseCategorySchema,
  type Expense,
  type ExpenseInput,
} from './expenses.api';

const amount = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^\d{1,12}([.,]\d{1,2})?$/.test(value),
    'Введите неотрицательную сумму с точностью до двух знаков',
  );
const schema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Введите название')
      .max(120, 'Не больше 120 символов'),
    category: expenseCategorySchema,
    date: z
      .string()
      .refine(
        (value) => value === '' || z.iso.date().safeParse(value).success,
        'Выберите корректную дату',
      ),
    plannedAmount: amount,
    actualAmount: amount,
    notes: z.string().trim().max(5000, 'Не больше 5000 символов'),
  })
  .refine((value) => value.plannedAmount !== '' || value.actualAmount !== '', {
    path: ['plannedAmount'],
    message: 'Укажите хотя бы одну сумму — план или факт',
  });
type Values = z.infer<typeof schema>;

export function ExpenseForm({
  expense,
  currency,
  pending,
  error,
  onSubmit,
  onClose,
  onReload,
}: {
  expense?: Expense;
  currency: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: ExpenseInput) => void;
  onClose: () => void;
  onReload: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: expense?.title ?? '',
      category: expense?.category ?? 'OTHER',
      date: expense?.date ?? '',
      plannedAmount: expense?.plannedAmount ?? '',
      actualAmount: expense?.actualAmount ?? '',
      notes: expense?.notes ?? '',
    },
  });
  const titleRef = useRef<HTMLInputElement | null>(null);
  const { ref, ...titleField } = register('title');
  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  return (
    <form
      noValidate
      aria-busy={pending}
      onSubmit={handleSubmit((values) =>
        onSubmit({
          ...values,
          date: values.date || null,
          plannedAmount:
            values.plannedAmount === ''
              ? null
              : values.plannedAmount.replace(',', '.'),
          actualAmount:
            values.actualAmount === ''
              ? null
              : values.actualAmount.replace(',', '.'),
        }),
      )}
    >
      <fieldset disabled={pending} className="min-w-0 space-y-4 sm:space-y-5">
        <div className="space-y-2">
          <label htmlFor="expense-title" className="text-xs font-semibold">
            Название расхода
          </label>
          <Input
            id="expense-title"
            maxLength={120}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'expense-title-error' : undefined}
            {...titleField}
            ref={(node) => {
              ref(node);
              titleRef.current = node;
            }}
          />
          {errors.title && (
            <p
              role="alert"
              id="expense-title-error"
              className="text-xs text-destructive"
            >
              {errors.title.message}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="expense-category" className="text-xs font-semibold">
              Категория
            </label>
            <select
              id="expense-category"
              className="h-12 w-full min-w-0 rounded-xl border border-border bg-card px-3.5 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-ring"
              {...register('category')}
            >
              {Object.entries(expenseCategories).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="expense-date" className="text-xs font-semibold">
              Дата · необязательно
            </label>
            <Input
              id="expense-date"
              type="date"
              aria-invalid={Boolean(errors.date)}
              aria-describedby={
                errors.date ? 'expense-date-error' : 'expense-date-hint'
              }
              {...register('date')}
            />
            {errors.date ? (
              <p
                role="alert"
                id="expense-date-error"
                className="text-xs text-destructive"
              >
                {errors.date.message}
              </p>
            ) : (
              <p
                id="expense-date-hint"
                className="text-[11px] leading-5 text-muted-foreground"
              >
                Дата оплаты или планируемой траты, в том числе до начала поездки
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(['plannedAmount', 'actualAmount'] as const).map((field) => (
            <div key={field} className="space-y-2">
              <label
                htmlFor={`expense-${field}`}
                className="text-xs font-semibold"
              >
                {field === 'plannedAmount' ? 'План' : 'Факт'} · {currency}
              </label>
              <Input
                id={`expense-${field}`}
                inputMode="decimal"
                maxLength={32}
                placeholder="Сумма неизвестна"
                aria-invalid={Boolean(errors[field])}
                aria-describedby={
                  errors[field]
                    ? `expense-${field}-error`
                    : 'expense-amount-hint'
                }
                {...register(field)}
              />
              {errors[field] && (
                <p
                  role="alert"
                  id={`expense-${field}-error`}
                  className="text-xs text-destructive"
                >
                  {errors[field].message}
                </p>
              )}
            </div>
          ))}
        </div>
        <p
          id="expense-amount-hint"
          className="text-xs leading-6 text-muted-foreground"
        >
          Укажите планируемую сумму, фактическую или обе, пустое поле означает,
          что сумма пока неизвестна
        </p>
        <div className="space-y-2">
          <label htmlFor="expense-notes" className="text-xs font-semibold">
            Заметка
          </label>
          <textarea
            id="expense-notes"
            rows={3}
            maxLength={5000}
            className="w-full min-w-0 resize-y rounded-xl border border-border bg-card px-3.5 py-3 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-ring"
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? 'expense-notes-error' : undefined}
            {...register('notes')}
          />
          {errors.notes && (
            <p
              role="alert"
              id="expense-notes-error"
              className="text-xs text-destructive"
            >
              {errors.notes.message}
            </p>
          )}
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/5 p-3 text-xs leading-5 text-destructive"
          >
            {error.message}
          </p>
        )}
        {error instanceof TripError && error.status === 409 && (
          <div className="space-y-2">
            <p className="text-xs leading-5 text-muted-foreground">
              При загрузке актуальных данных несохранённые правки будут сброшены
            </p>
            <Button variant="ghost" onClick={onReload}>
              Обновить расходы
            </Button>
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          <Button type="submit" className="px-3 sm:px-5">
            {pending ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
                Сохраняем
              </>
            ) : (
              'Сохранить расход'
            )}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
