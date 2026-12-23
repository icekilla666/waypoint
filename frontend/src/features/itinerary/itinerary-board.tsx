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
  initialDate,
  onReload,
}: {
  trip: Itinerary;
  initialDate: string;
  onReload: () => void;
}) {
  const readOnly = !canEditTrip(trip.role);
  const [offset, setOffset] = useState(() =>
    dayOffset(trip.startDate, initialDate),
  );
  const [dragging, setDragging] = useState(false);
  const [editor, setEditor] = useState<ActivityEditor | null>(null);
  const [deleting, setDeleting] = useState<{
    id: string;
    version: string;
  } | null>(null);
  const dayCount = dayOffset(trip.startDate, trip.endDate) + 1;
  const firstDay = Math.min(offset, Math.max(0, dayCount - 1));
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
                setOffset(dayOffset(trip.startDate, value));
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
          trip={trip}
          editor={editor}
          onClose={() => setEditor(null)}
          onReload={reload}
        />
      )}
    </>
  );
}
