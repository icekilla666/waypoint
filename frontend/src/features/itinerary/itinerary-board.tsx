'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dateAt, dayOffset } from '@/features/trips/trip-dates';
import { canEditTrip } from '@/features/trips/trip-role';
import { ActivityDialog, type ActivityEditor } from './activity-dialog';
import { useItineraryChange } from './use-itinerary-change';
import { ItineraryDays } from './itinerary-days';
import { type Activity, type Itinerary } from './itinerary.api';

export function ItineraryBoard({
  trip,
  date,
  onDateChange,
  onReload,
}: {
  trip: Itinerary;
  date: string;
  onDateChange: (date: string) => void;
  onReload: () => void;
}) {
  const readOnly = !canEditTrip(trip.role);
  const [dragging, setDragging] = useState(false);
  const [editor, setEditor] = useState<ActivityEditor | null>(null);
  const [deleting, setDeleting] = useState<{
    id: string;
    version: string;
  } | null>(null);
  const dayCount = dayOffset(trip.startDate, trip.endDate) + 1;
  const firstDay = dayOffset(trip.startDate, date);
  const days = Array.from(
    { length: Math.min(3, dayCount - firstDay) },
    (_, index) => dateAt(trip.startDate, firstDay + index),
  );
  const mutation = useItineraryChange(trip.id, () => {
    setDeleting(null);
  });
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
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-2xl bg-card p-3 sm:flex sm:justify-between sm:p-5">
        <div className="min-w-0 space-y-2">
          <label htmlFor="plan-date" className="text-xs font-semibold">
            Перейти к дню
          </label>
          <Input
            id="plan-date"
            type="date"
            min={trip.startDate}
            max={trip.endDate}
            disabled={dragging || mutation.isPending}
            value={date}
            onChange={(event) => {
              const value = event.target.value;
              if (value >= trip.startDate && value <= trip.endDate)
                onDateChange(value);
            }}
          />
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            disabled={dragging || mutation.isPending || firstDay === 0}
            aria-label="Предыдущие дни"
            onClick={() =>
              onDateChange(dateAt(trip.startDate, Math.max(0, firstDay - 3)))
            }
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            disabled={
              dragging || mutation.isPending || firstDay + 3 >= dayCount
            }
            aria-label="Следующие дни"
            onClick={() => onDateChange(dateAt(trip.startDate, firstDay + 3))}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-6 text-muted-foreground">
        Местное время мероприятий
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
          ? 'Только просмотр'
          : 'Для переноса потяните за ручку или нажмите пробел и используйте стрелки'}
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
          trip={trip}
          editor={editor}
          onClose={() => setEditor(null)}
          onReload={reload}
          onSaved={(next) => {
            if (!days.includes(next)) onDateChange(next);
          }}
        />
      )}
    </>
  );
}
