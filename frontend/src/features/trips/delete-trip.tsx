'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { deleteTrip, TripError, tripKeys, type Trip } from './trips.api';
import { useTripAuthError } from './use-trip-auth-error';

export function DeleteTrip({
  trip,
  onReload,
}: {
  trip: Trip;
  onReload: () => void;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const version = useRef(trip.updatedAt);
  const titleId = useId();
  const descriptionId = useId();
  const mutation = useMutation({
    mutationFn: () => deleteTrip(trip.id, version.current),
    retry: false,
    async onSuccess() {
      dialog.current?.close();
      await client.cancelQueries({ queryKey: tripKeys.all });
      client.removeQueries({ queryKey: tripKeys.detail(trip.id), exact: true });
      await client.invalidateQueries({ queryKey: tripKeys.all });
      router.replace('/trips');
    },
  });
  useTripAuthError(mutation.error);
  function close() {
    dialog.current?.close();
    mutation.reset();
  }

  return (
    <>
      <Button
        variant="ghost"
        className="text-destructive hover:bg-destructive/5"
        onClick={() => {
          version.current = trip.updatedAt;
          mutation.reset();
          dialog.current?.showModal();
        }}
      >
        <Trash2 aria-hidden="true" />
        Удалить
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-3rem)] w-[calc(100%-3rem)] max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/30 sm:p-8"
        onCancel={(event) => {
          if (mutation.isPending) event.preventDefault();
          else mutation.reset();
        }}
      >
        <h2 id={titleId} className="font-display text-2xl">
          Удалить путешествие
        </h2>
        <p
          id={descriptionId}
          className="mt-4 break-words text-sm leading-7 text-muted-foreground"
        >
          Путешествие «{trip.title}» будет удалено
          <br />
          Отменить действие не получится
        </p>
        {mutation.error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-destructive/5 p-3 text-xs leading-5 text-destructive"
          >
            {mutation.error.message}
          </p>
        )}
        {mutation.error instanceof TripError &&
          mutation.error.status === 409 && (
            <Button
              variant="ghost"
              className="mt-3"
              onClick={() => {
                close();
                onReload();
              }}
            >
              Загрузить актуальные данные
            </Button>
          )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={mutation.isPending} onClick={close}>
            Отмена
          </Button>
          <Button
            disabled={mutation.isPending || mutation.isSuccess}
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? (
              <>
                <LoaderCircle
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Удаляем
              </>
            ) : (
              'Удалить путешествие'
            )}
          </Button>
        </div>
      </dialog>
    </>
  );
}
