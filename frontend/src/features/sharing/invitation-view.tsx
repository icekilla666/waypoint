'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import {
  AuthError,
  currentUserKey,
  getCurrentUser,
  logout,
} from '@/features/auth/auth.api';
import { tripRoleLabels } from '@/features/trips/trip-role';
import { tripKeys } from '@/features/trips/trips.api';
import { invitationAuthHref, readInvitationToken } from './invitation-link';
import { acceptInvitation, previewInvitation } from './sharing.api';

function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function InvitationReview({ token, email }: { token: string; email: string }) {
  const client = useQueryClient();
  const router = useRouter();
  const preview = useMutation({
    mutationFn: previewInvitation,
    gcTime: 0,
    retry: false,
  });
  const { mutate } = preview;
  useEffect(() => {
    mutate(token);
  }, [mutate, token]);
  const accept = useMutation({
    mutationFn: acceptInvitation,
    gcTime: 0,
    retry: false,
    async onSuccess(trip) {
      await client.invalidateQueries({ queryKey: tripKeys.all });
      router.replace(`/trips/${trip.id}`);
    },
  });
  const switchAccount = useMutation({
    mutationFn: logout,
    retry: false,
    onSuccess() {
      client.clear();
      router.replace(invitationAuthHref('/login', `#${token}`));
    },
  });
  return (
    <>
      <h1 className="font-display text-4xl tracking-tight">
        Путешествуйте вместе
      </h1>
      <p className="mt-4 break-words text-xs leading-6 text-muted-foreground">
        Вы вошли как {email}
      </p>
      {preview.isIdle || preview.isPending ? (
        <p role="status" className="mt-6 text-sm text-muted-foreground">
          Проверяем приглашение
        </p>
      ) : preview.isError ? (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-destructive/5 p-4 text-sm leading-7 text-destructive"
        >
          {preview.error.message}
        </p>
      ) : (
        <>
          <h2 className="mt-7 break-words font-display text-2xl">
            {preview.data.title}
          </h2>
          <p className="mt-4 break-words text-sm leading-7 text-muted-foreground">
            Вас приглашает {preview.data.ownerName}
          </p>
          <p className="mt-3 text-sm leading-7">
            Роль · {tripRoleLabels[preview.data.role]}
            {preview.data.role === 'EDITOR'
              ? ' · редактирование маршрута и расходов'
              : ' · только просмотр'}
          </p>
          <Button
            className="mt-7 w-full"
            disabled={
              accept.isPending || accept.isSuccess || switchAccount.isPending
            }
            onClick={() => accept.mutate(token)}
          >
            {accept.isPending || accept.isSuccess ? (
              <>
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
                Присоединяемся
              </>
            ) : (
              <>
                Присоединиться
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </>
      )}
      {accept.error && (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-destructive/5 p-3 text-xs leading-6 text-destructive"
        >
          {accept.error.message}
        </p>
      )}
      {switchAccount.error && (
        <p role="alert" className="mt-5 text-xs text-destructive">
          {switchAccount.error.message}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          variant="ghost"
          disabled={
            accept.isPending || accept.isSuccess || switchAccount.isPending
          }
          onClick={() => switchAccount.mutate()}
        >
          Войти в другой аккаунт
        </Button>
        <Button asChild variant="ghost">
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </div>
    </>
  );
}

export function InvitationView() {
  const token = useSyncExternalStore(
    subscribe,
    () => readInvitationToken(window.location.hash),
    () => undefined,
  );
  const query = useQuery({
    queryKey: currentUserKey,
    queryFn: getCurrentUser,
    enabled: typeof token === 'string',
    staleTime: 0,
    retry: false,
  });
  if (token === null)
    return (
      <>
        <h1 className="font-display text-3xl">Проверьте ссылку приглашения</h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">
          Попросите владельца отправить полную ссылку
        </p>
        <Button asChild className="mt-6">
          <Link href="/trips">Мои путешествия</Link>
        </Button>
      </>
    );
  if (token === undefined || query.isPending)
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        Открываем приглашение
      </p>
    );
  if (query.isError) {
    if (query.error instanceof AuthError && query.error.status === 401)
      return (
        <>
          <h1 className="font-display text-4xl tracking-tight">
            Вас пригласили в путешествие
          </h1>
          <p className="mt-5 text-sm leading-7 text-muted-foreground">
            Войдите или создайте аккаунт на email, для которого владелец оформил
            приглашение
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild>
              <Link href={invitationAuthHref('/login', `#${token}`)}>
                Войти
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href={invitationAuthHref('/register', `#${token}`)}>
                Создать аккаунт
              </Link>
            </Button>
          </div>
        </>
      );
    return (
      <>
        <p role="alert" className="text-sm leading-7 text-muted-foreground">
          {query.error.message}
        </p>
        <Button className="mt-6" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </>
    );
  }
  return (
    <InvitationReview
      key={`${query.data.id}:${token}`}
      token={token}
      email={query.data.email}
    />
  );
}
