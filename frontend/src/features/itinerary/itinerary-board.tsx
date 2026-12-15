'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatTripDate } from '@/features/trips/trip.format';
import { TripError, tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { ActivityForm } from './activity-form';
import {
  changeItinerary,
  type Activity,
  type Itinerary,
  type ItineraryCommand,
} from './itinerary.api';

function dateAt(startDate: string, offset: number) {
  const date = new Date(`${startDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function ActivityDialog({
  pending,
  onClose,
  children,
  editing,
}: {
  pending: boolean;
  onClose: () => void;
  children: React.ReactNode;
  editing: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-3rem)] w-[calc(100%-3rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/30 sm:p-8"
      onCancel={(event) => {
        if (pending) event.preventDefault();
        else onClose();
      }}
    >
      <h2 id={titleId} className="mb-6 font-display text-2xl">
        {editing ? 'Изменить мероприятие' : 'Новое мероприятие'}
      </h2>
      {children}
    </dialog>
  );
}

export function ItineraryBoard({
  trip,
  onReload,
}: {
  trip: Itinerary;
  onReload: () => void;
}) {
  const client = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [editor, setEditor] = useState<{
    date: string;
    activity?: Activity;
    version: string;
  } | null>(null);
  const [deleting, setDeleting] = useState<{
    id: string;
    version: string;
  } | null>(null);
  const dayCount =
    Math.round(
      (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86_400_000,
    ) + 1;
  const firstDay = Math.min(offset, Math.max(0, dayCount - 1));
  const days = Array.from(
    { length: Math.min(3, dayCount - firstDay) },
    (_, index) => dateAt(trip.startDate, firstDay + index),
  );
  const mutation = useMutation({
    mutationFn: ({
      command,
      version,
    }: {
      command: ItineraryCommand;
      version: string;
    }) => changeItinerary({ id: trip.id, updatedAt: version }, command),
    retry: false,
    async onSuccess(result) {
      await client.cancelQueries({ queryKey: tripKeys.all });
      client.setQueryData(tripKeys.itinerary(trip.id), result);
      setEditor(null);
      setDeleting(null);
      await client.invalidateQueries({
        queryKey: tripKeys.all,
        predicate: (query) => query.queryKey[1] !== 'itinerary',
      });
    },
  });
  useTripAuthError(mutation.error);
  function reload() {
    setEditor(null);
    setDeleting(null);
    mutation.reset();
    onReload();
  }
  function open(date: string, activity?: Activity) {
    mutation.reset();
    setDeleting(null);
    setEditor({ date, activity, version: trip.updatedAt });
  }
  return (
    <>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="space-y-2">
          <label htmlFor="plan-date" className="text-xs font-semibold">
            Перейти к дню
          </label>
          <Input
            id="plan-date"
            type="date"
            min={trip.startDate}
            max={trip.endDate}
            value={days[0]}
            onChange={(event) => {
              const value = event.target.value;
              if (value >= trip.startDate && value <= trip.endDate)
                setOffset(
                  Math.round(
                    (Date.parse(value) - Date.parse(trip.startDate)) /
                      86_400_000,
                  ),
                );
            }}
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            disabled={firstDay === 0}
            aria-label="Предыдущие дни"
            onClick={() => setOffset(Math.max(0, firstDay - 3))}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={firstDay + 3 >= dayCount}
            aria-label="Следующие дни"
            onClick={() => setOffset(firstDay + 3)}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-6 text-muted-foreground">
        Время указывается по местному времени мероприятия
      </p>
      {trip.activities.length >= 500 && (
        <p className="mt-4 text-xs text-muted-foreground">
          Добавлено 500 мероприятий — достигнут лимит путешествия
        </p>
      )}
      {mutation.error && !editor && (
        <div className="mt-5 space-y-3 rounded-xl bg-destructive/5 p-4">
          <p role="alert" className="text-xs leading-5 text-destructive">
            {mutation.error.message}
          </p>
          {mutation.error instanceof TripError &&
            mutation.error.status === 409 && (
              <Button variant="ghost" onClick={reload}>
                Загрузить актуальный план
              </Button>
            )}
        </div>
      )}
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-3">
        {days.map((date, index) => (
          <section
            key={date}
            aria-label={formatTripDate(date)}
            className="min-w-0 rounded-2xl border border-border bg-secondary/35 p-4"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary">
              День {firstDay + index + 1}
            </p>
            <h2 className="mt-2 text-sm font-bold">{formatTripDate(date)}</h2>
            <ol className="mt-5 space-y-3">
              {trip.activities
                .filter((activity) => activity.date === date)
                .map((activity) => (
                  <li
                    key={activity.id}
                    className="rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock3 className="size-3.5" aria-hidden="true" />
                      {activity.startTime ?? 'Время не указано'}
                      {activity.durationMinutes !== null &&
                        ` · ${activity.durationMinutes} мин`}
                    </div>
                    <h3 className="mt-3 break-words text-sm font-bold">
                      {activity.title}
                    </h3>
                    {activity.notes && (
                      <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-6 text-muted-foreground">
                        {activity.notes}
                      </p>
                    )}
                    <div className="mt-3 flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={mutation.isPending}
                        aria-label={`Изменить ${activity.title}`}
                        onClick={() => open(date, activity)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        disabled={mutation.isPending}
                        aria-label={`Удалить ${activity.title}`}
                        onClick={() => {
                          mutation.reset();
                          setDeleting({
                            id: activity.id,
                            version: trip.updatedAt,
                          });
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                    {deleting?.id === activity.id && (
                      <div className="mt-3 border-t border-border pt-3">
                        <p className="text-xs leading-5">
                          Удалить мероприятие и заметку без возможности
                          восстановления
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button
                            variant="ghost"
                            disabled={mutation.isPending}
                            onClick={() => setDeleting(null)}
                          >
                            Отмена
                          </Button>
                          <Button
                            disabled={mutation.isPending}
                            className="bg-destructive text-white hover:bg-destructive/90"
                            onClick={() =>
                              mutation.mutate({
                                command: { type: 'delete', id: activity.id },
                                version: deleting.version,
                              })
                            }
                          >
                            {mutation.isPending ? 'Удаляем' : 'Удалить'}
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
            </ol>
            {!trip.activities.some((activity) => activity.date === date) && (
              <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs leading-6 text-muted-foreground">
                Здесь пока нет планов
              </p>
            )}
            <Button
              variant="ghost"
              className="mt-4 w-full"
              disabled={mutation.isPending || trip.activities.length >= 500}
              onClick={() => open(date)}
            >
              <Plus aria-hidden="true" />
              Добавить мероприятие
            </Button>
          </section>
        ))}
      </div>
      {editor && (
        <ActivityDialog
          pending={mutation.isPending}
          editing={Boolean(editor.activity)}
          onClose={() => setEditor(null)}
        >
          <ActivityForm
            trip={trip}
            date={editor.date}
            activity={editor.activity}
            pending={mutation.isPending}
            error={mutation.error}
            onClose={() => setEditor(null)}
            onReload={reload}
            onSubmit={(input) =>
              mutation.mutate({
                command: editor.activity
                  ? { type: 'update', id: editor.activity.id, input }
                  : { type: 'create', input },
                version: editor.version,
              })
            }
          />
        </ActivityDialog>
      )}
    </>
  );
}
