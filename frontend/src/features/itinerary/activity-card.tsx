'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Clock3,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { Activity } from './itinerary.api';

export function ActivityCard({
  readOnly,
  activity,
  pending,
  dragging,
  deleting,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
  onEarlier,
  onLater,
}: {
  readOnly: boolean;
  activity: Activity;
  pending: boolean;
  dragging: boolean;
  deleting: boolean;
  onEdit: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
  onEarlier?: () => void;
  onLater?: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: activity.id, disabled: pending || readOnly });
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      }}
      className="rounded-xl border border-border bg-card p-4 motion-reduce:!transition-none"
    >
      <div className="flex items-start gap-2">
        {!readOnly && (
          <Button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            variant="ghost"
            size="icon"
            disabled={pending}
            className="-ml-2 -mt-2 shrink-0 touch-none cursor-grab active:cursor-grabbing"
            aria-label={`Переместить ${activity.title}`}
          >
            <GripVertical aria-hidden="true" />
          </Button>
        )}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-muted-foreground">
          <Clock3 className="size-3.5" aria-hidden="true" />
          {activity.startTime ?? 'Время не указано'}
          {activity.durationMinutes !== null &&
            ` · ${activity.durationMinutes} мин`}
        </div>
      </div>
      <h3 className="mt-3 break-words text-sm font-bold">{activity.title}</h3>
      {activity.place && (
        <div className="mt-3 space-y-1 text-[11px] leading-5 text-muted-foreground">
          <a
            href={activity.place.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="break-words font-semibold text-primary underline underline-offset-2"
          >
            {activity.place.name}
          </a>
          <p>
            {activity.place.latitude.toFixed(5)},{' '}
            {activity.place.longitude.toFixed(5)}
          </p>
        </div>
      )}
      {activity.notes && (
        <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-6 text-muted-foreground">
          {activity.notes}
        </p>
      )}
      {!readOnly && (
        <div className="mt-3 flex flex-wrap justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            disabled={pending || dragging || !onEarlier}
            aria-label={`Переместить ${activity.title} выше`}
            onClick={onEarlier}
          >
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={pending || dragging || !onLater}
            aria-label={`Переместить ${activity.title} ниже`}
            onClick={onLater}
          >
            <ArrowDown aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={pending || dragging}
            aria-label={`Изменить ${activity.title}`}
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive"
            disabled={pending || dragging}
            aria-label={`Удалить ${activity.title}`}
            onClick={onAskDelete}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      )}
      {deleting && !readOnly && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-xs leading-5">
            Удалить мероприятие и заметку без возможности восстановления
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              disabled={pending || dragging}
              onClick={onCancelDelete}
            >
              Отмена
            </Button>
            <Button
              disabled={pending || dragging}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={onDelete}
            >
              {pending ? 'Удаляем' : 'Удалить'}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
