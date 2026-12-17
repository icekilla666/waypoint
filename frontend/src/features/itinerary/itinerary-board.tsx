'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { canEditTrip } from '@/features/trips/trip-role';
import { ActivityForm } from './activity-form';
import { ItineraryDays } from './itinerary-days';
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
  const readOnly = !canEditTrip(trip.role);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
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
            disabled={dragging || mutation.isPending}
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
            disabled={dragging || mutation.isPending || firstDay === 0}
            aria-label="Предыдущие дни"
            onClick={() => setOffset(Math.max(0, firstDay - 3))}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={
              dragging || mutation.isPending || firstDay + 3 >= dayCount
            }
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
          <Button variant="ghost" onClick={reload}>
            Загрузить актуальный план
          </Button>
        </div>
      )}
      <p className="mt-2 text-xs leading-6 text-muted-foreground">
        {readOnly
          ? 'Роль Viewer · план доступен только для просмотра'
          : 'Перетаскивайте за ручку или используйте пробел и стрелки на клавиатуре'}
      </p>
      {mutation.isPending && (
        <p role="status" className="mt-4 text-xs text-primary">
          Сохраняем план
        </p>
      )}
      {mutation.isSuccess && (
        <p role="status" className="mt-4 text-xs text-primary">
          План сохранён
        </p>
      )}
      <ItineraryDays
        readOnly={readOnly}
        trip={trip}
        days={days}
        firstDay={firstDay}
        pending={mutation.isPending}
        deletingId={deleting?.id}
        onEdit={(activity) => open(activity.date, activity)}
        onAskDelete={(activity) => {
          mutation.reset();
          setDeleting({ id: activity.id, version: trip.updatedAt });
        }}
        onCancelDelete={() => setDeleting(null)}
        onDelete={(activity) => {
          if (deleting)
            mutation.mutate({
              command: { type: 'delete', id: activity.id },
              version: deleting.version,
            });
        }}
        onAdd={open}
        onMove={async (activities, version) => {
          await mutation.mutateAsync({
            command: {
              type: 'reorder',
              activities: activities.map(({ id, date }) => ({ id, date })),
            },
            version,
          });
        }}
        onDraggingChange={(value) => {
          setDragging(value);
          if (value) {
            mutation.reset();
            setDeleting(null);
          }
        }}
      />
      {editor && !readOnly && (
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
