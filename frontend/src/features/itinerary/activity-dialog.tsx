'use client';

import { useEffect, useId, useRef } from 'react';
import { ActivityForm } from './activity-form';
import type { Activity, Itinerary } from './itinerary.api';
import { useItineraryChange } from './use-itinerary-change';

export type ActivityEditor = {
  date: string;
  version: string;
  activity?: Omit<Activity, 'place'>;
};

export function ActivityDialog({
  trip,
  editor,
  onClose,
  onReload,
  onSaved,
}: {
  trip: Pick<Itinerary, 'id' | 'startDate' | 'endDate'>;
  editor: ActivityEditor;
  onClose: () => void;
  onReload: () => void;
  onSaved?: (date: string) => void;
}) {
  const mutation = useItineraryChange(trip.id, (command) => {
    onClose();
    if (command.type === 'update' || command.type === 'create')
      onSaved?.(command.input.date);
  });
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
      className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-4 text-foreground shadow-xl backdrop:bg-foreground/30 sm:max-h-[calc(100dvh-3rem)] sm:p-8"
      onCancel={(event) => {
        if (mutation.isPending) event.preventDefault();
        else onClose();
      }}
    >
      <h2 id={titleId} className="mb-6 font-display text-2xl">
        {editor.activity ? 'Изменить мероприятие' : 'Новое мероприятие'}
      </h2>
      <ActivityForm
        trip={trip}
        date={editor.date}
        activity={editor.activity}
        pending={mutation.isPending}
        error={mutation.error}
        onClose={onClose}
        onReload={() => {
          onClose();
          onReload();
        }}
        onSubmit={(input) =>
          mutation.mutate({
            command: editor.activity
              ? { type: 'update', id: editor.activity.id, input }
              : { type: 'create', input },
            version: editor.version,
          })
        }
      />
    </dialog>
  );
}
