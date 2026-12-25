'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Activity, ActivityInput, Itinerary } from './itinerary.api';
import { TripError } from '@/features/trips/trips.api';

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Введите название')
    .max(120, 'Не больше 120 символов'),
  date: z.iso.date({ error: 'Выберите дату' }),
  startTime: z
    .string()
    .refine(
      (value) => value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
      'Укажите время от 00:00 до 23:59',
    ),
  durationMinutes: z
    .string()
    .refine(
      (value) =>
        value === '' ||
        (/^\d{1,4}$/.test(value) &&
          Number(value) >= 1 &&
          Number(value) <= 1440),
      'Укажите от 1 до 1440 минут',
    ),
  notes: z.string().trim().max(5000, 'Не больше 5000 символов'),
});
type Values = z.infer<typeof schema>;

export function ActivityForm({
  trip,
  activity,
  date,
  pending,
  error,
  onSubmit,
  onClose,
  onReload,
  initialTitle,
}: {
  trip: Pick<Itinerary, 'startDate' | 'endDate'>;
  activity?: Pick<
    Activity,
    'title' | 'date' | 'startTime' | 'durationMinutes' | 'notes'
  >;
  date: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: ActivityInput) => void;
  onClose: () => void;
  onReload: () => void;
  initialTitle?: string;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: activity?.title ?? initialTitle?.slice(0, 120) ?? '',
      date: activity?.date ?? date,
      startTime: activity?.startTime ?? '',
      durationMinutes: activity?.durationMinutes?.toString() ?? '',
      notes: activity?.notes ?? '',
    },
  });
  const fields = [
    { key: 'title', label: 'Название', type: 'text', maxLength: 120 },
    {
      key: 'date',
      label: 'День',
      type: 'date',
      min: trip.startDate,
      max: trip.endDate,
    },
    { key: 'startTime', label: 'Местное время · необязательно', type: 'time' },
    {
      key: 'durationMinutes',
      label: 'Длительность в минутах · необязательно',
      type: 'number',
      min: 1,
      max: 1440,
      step: 1,
    },
  ] as const;
  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => {
        if (values.date < trip.startDate || values.date > trip.endDate) {
          setError('date', { message: 'Выберите день в пределах путешествия' });
          return;
        }
        onSubmit({
          ...values,
          startTime: values.startTime || null,
          durationMinutes:
            values.durationMinutes === ''
              ? null
              : Number(values.durationMinutes),
        });
      })}
      aria-busy={pending}
    >
      <fieldset disabled={pending} className="min-w-0 space-y-4 sm:space-y-5">
        {fields.map(({ key, label, ...props }) => (
          <div className="space-y-2" key={key}>
            <label
              htmlFor={`activity-${key}`}
              className="text-xs font-semibold"
            >
              {label}
            </label>
            <Input
              id={`activity-${key}`}
              {...props}
              aria-invalid={Boolean(errors[key])}
              aria-describedby={
                errors[key] ? `activity-${key}-error` : undefined
              }
              {...register(key)}
            />
            {errors[key] && (
              <p
                id={`activity-${key}-error`}
                role="alert"
                className="text-xs text-destructive"
              >
                {errors[key].message}
              </p>
            )}
          </div>
        ))}
        <div className="space-y-2">
          <label htmlFor="activity-notes" className="text-xs font-semibold">
            Заметка
          </label>
          <textarea
            id="activity-notes"
            rows={4}
            maxLength={5000}
            className="w-full min-w-0 resize-y rounded-xl border border-border bg-card px-3.5 py-3 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-ring"
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? 'activity-notes-error' : undefined}
            {...register('notes')}
          />
          {errors.notes && (
            <p
              id="activity-notes-error"
              role="alert"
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
              При загрузке актуального плана несохранённые правки будут сброшены
            </p>
            <Button variant="ghost" onClick={onReload}>
              Загрузить актуальный план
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
              'Сохранить мероприятие'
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
