'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/button';

export function RemoveMemberDialog({
  name,
  email,
  pending,
  error,
  onClose,
  onConfirm,
  onReload,
}: {
  name: string;
  email: string | null;
  pending: boolean;
  error: Error | null;
  onClose: () => void;
  onConfirm: () => void;
  onReload: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const element = ref.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-3rem)] w-[calc(100%-3rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/30 sm:p-8"
      onCancel={(event) => {
        if (pending) event.preventDefault();
        else onClose();
      }}
    >
      <h2 id={titleId} className="font-display text-2xl">
        Удалить участника
      </h2>
      <p className="mt-5 break-words text-sm font-bold">{name}</p>
      {email && (
        <p className="mt-2 break-words text-xs text-muted-foreground">
          {email}
        </p>
      )}
      <p
        id={descriptionId}
        className="mt-4 text-sm leading-7 text-muted-foreground"
      >
        Участник потеряет доступ к путешествию, его мероприятия и расходы
        останутся в плане, для возвращения понадобится новое приглашение
      </p>
      {error && (
        <div className="mt-5 space-y-3">
          <p
            role="alert"
            className="rounded-xl bg-destructive/5 p-3 text-xs leading-6 text-destructive"
          >
            {error.message}
          </p>
          <Button variant="ghost" disabled={pending} onClick={onReload}>
            Обновить участников
          </Button>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="ghost" disabled={pending} onClick={onClose}>
          Отмена
        </Button>
        <Button
          className="bg-destructive text-white hover:bg-destructive/90"
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? 'Удаляем участника' : 'Удалить участника'}
        </Button>
      </div>
    </dialog>
  );
}
