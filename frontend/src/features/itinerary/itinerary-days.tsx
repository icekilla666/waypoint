'use client';

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDndContext,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { formatTripDate } from '@/features/trips/trip.format';
import { ActivityCard } from './activity-card';
import { moveActivity } from './activity-order';
import type { Activity, Itinerary } from './itinerary.api';

const collisionDetection: CollisionDetection = (args) => {
  if (!args.pointerCoordinates)
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (container) =>
          !String(container.id).startsWith('day:') ||
          container.data.current?.empty === true,
      ),
    });
  const collisions = pointerWithin(args);
  const activities = collisions.filter(
    (collision) => !String(collision.id).startsWith('day:'),
  );
  return activities.length ? activities : collisions;
};

function Day({
  tripId,
  readOnly,
  date,
  number,
  activities,
  disabled,
  children,
  onAdd,
  canAdd,
}: {
  tripId: string;
  readOnly: boolean;
  date: string;
  number: number;
  activities: Activity[];
  disabled: boolean;
  children: React.ReactNode;
  onAdd: () => void;
  canAdd: boolean;
}) {
  const { setNodeRef } = useDroppable({
    id: `day:${date}`,
    disabled: disabled || readOnly,
    data: { empty: activities.length === 0 },
  });
  const { active, over } = useDndContext();
  const target =
    activities.some((activity) => activity.id === over?.id) ||
    over?.id === `day:${date}`;
  return (
    <section
      ref={setNodeRef}
      aria-label={formatTripDate(date)}
      className={`min-w-0 rounded-2xl border p-4 ${active && target ? 'border-primary bg-secondary' : 'border-border bg-secondary/35'}`}
    >
      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-primary">
        День {number}
      </p>
      <h2 className="mt-2 text-sm font-bold">{formatTripDate(date)}</h2>
      <Link
        href={`/trips/${tripId}/map?${new URLSearchParams({ date })}`}
        className="mt-3 inline-block rounded text-xs font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Маршрут дня
      </Link>
      <SortableContext
        items={activities.map((activity) => activity.id)}
        strategy={verticalListSortingStrategy}
      >
        <ol className="mt-5 space-y-3">{children}</ol>
      </SortableContext>
      {activities.length === 0 && (
        <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs leading-6 text-muted-foreground">
          Здесь пока нет планов
        </p>
      )}
      {!readOnly && (
        <Button
          variant="ghost"
          className="mt-4 w-full"
          disabled={disabled || Boolean(active) || !canAdd}
          onClick={onAdd}
        >
          <Plus aria-hidden="true" />
          Добавить мероприятие
        </Button>
      )}
    </section>
  );
}

export function ItineraryDays({
  readOnly,
  trip,
  days,
  firstDay,
  pending,
  deletingId,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
  onAdd,
  onMove,
  onDraggingChange,
}: {
  readOnly: boolean;
  trip: Itinerary;
  days: string[];
  firstDay: number;
  pending: boolean;
  deletingId?: string;
  onEdit: (activity: Activity) => void;
  onAskDelete: (activity: Activity) => void;
  onCancelDelete: () => void;
  onDelete: (activity: Activity) => void;
  onAdd: (date: string) => void;
  onMove: (activities: Activity[], version: string) => Promise<void>;
  onDraggingChange: (dragging: boolean) => void;
}) {
  const contextId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Activity[] | null>(null);
  const source = useRef(trip);
  const activities = preview ?? trip.activities;
  const active = activities.find((activity) => activity.id === activeId);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  function dateFor(id: string) {
    return (
      activities.find((activity) => activity.id === id)?.date ??
      (id.startsWith('day:') ? id.slice(4) : undefined)
    );
  }
  function cancel() {
    setActiveId(null);
    onDraggingChange(false);
  }
  async function persist(next: Activity[], version: string) {
    setPreview(next);
    try {
      await onMove(next, version);
    } catch {
      return;
    } finally {
      setPreview(null);
    }
  }
  async function finish({ active, over }: DragEndEvent) {
    cancel();
    if (!over || active.id === over.id) return;
    const original = source.current;
    const item = original.activities.find(
      (activity) => activity.id === active.id,
    );
    const date = dateFor(String(over.id));
    if (!item || !date || !days.includes(date)) return;
    const target = original.activities.filter(
      (activity) => activity.date === date,
    );
    let index = target.findIndex((activity) => activity.id === over.id);
    if (index < 0) index = target.length;
    else if (
      item.date !== date &&
      active.rect.current.translated &&
      active.rect.current.translated.top +
        active.rect.current.translated.height / 2 >
        over.rect.top + over.rect.height / 2
    )
      index += 1;
    const next = moveActivity(original.activities, item.id, date, index);
    if (
      next.every(
        (activity, index) =>
          activity.id === original.activities[index]?.id &&
          activity.date === original.activities[index]?.date,
      )
    )
      return;
    await persist(next, original.updatedAt);
  }
  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Для переноса нажмите пробел или Enter, выберите место стрелками и нажмите пробел или Enter снова, для отмены нажмите Escape',
        },
        announcements: {
          onDragStart: ({ active }) =>
            `Перенос мероприятия ${activities.find((activity) => activity.id === active.id)?.title ?? ''}`,
          onDragOver: ({ over }) => {
            const date = over && dateFor(String(over.id));
            return date ? `День ${formatTripDate(date)}` : 'За пределами плана';
          },
          onDragEnd: () => 'Перетаскивание завершено',
          onDragCancel: () => 'Перенос отменён',
        },
      }}
      onDragStart={({ active }) => {
        source.current = trip;
        setActiveId(String(active.id));
        onDraggingChange(true);
      }}
      onDragCancel={cancel}
      onDragEnd={(event) => void finish(event)}
    >
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-3">
        {days.map((date, index) => {
          const items = activities.filter((activity) => activity.date === date);
          return (
            <Day
              tripId={trip.id}
              readOnly={readOnly}
              key={date}
              date={date}
              number={firstDay + index + 1}
              activities={items}
              disabled={pending}
              canAdd={activities.length < 500}
              onAdd={() => onAdd(date)}
            >
              {items.map((activity, index) => (
                <ActivityCard
                  readOnly={readOnly}
                  key={activity.id}
                  activity={activity}
                  pending={pending}
                  dragging={Boolean(activeId)}
                  deleting={deletingId === activity.id}
                  onEdit={() => onEdit(activity)}
                  onAskDelete={() => onAskDelete(activity)}
                  onCancelDelete={onCancelDelete}
                  onDelete={() => onDelete(activity)}
                  onEarlier={
                    index > 0
                      ? () =>
                          void persist(
                            moveActivity(
                              trip.activities,
                              activity.id,
                              date,
                              index - 1,
                            ),
                            trip.updatedAt,
                          )
                      : undefined
                  }
                  onLater={
                    index < items.length - 1
                      ? () =>
                          void persist(
                            moveActivity(
                              trip.activities,
                              activity.id,
                              date,
                              index + 1,
                            ),
                            trip.updatedAt,
                          )
                      : undefined
                  }
                />
              ))}
            </Day>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="max-w-sm rounded-xl border border-primary bg-card p-4 shadow-xl">
            <p className="break-words text-sm font-bold">{active.title}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {active.startTime ?? 'Время не указано'}
            </p>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
