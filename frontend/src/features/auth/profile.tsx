'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  LoaderCircle,
  LogOut,
  Mail,
  UserRound,
  Pencil,
} from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import logo from '@/assets/logo.png';
import { Button } from '@/components/ui/button';
import { AuthError, currentUserKey, getCurrentUser, logout } from './auth.api';
import { ProfileForm } from './profile-form';

export function Profile() {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: currentUserKey,
    queryFn: getCurrentUser,
    retry: false,
    staleTime: 0,
  });
  const exit = useMutation({
    mutationFn: logout,
    retry: false,
    async onSuccess() {
      await queryClient.cancelQueries();
      queryClient.clear();
      router.replace('/login');
    },
  });
  const unauthorized =
    query.error instanceof AuthError && query.error.status === 401;
  useEffect(() => {
    if (unauthorized) {
      queryClient.clear();
      router.replace('/login');
    }
  }, [unauthorized, queryClient, router]);

  if (query.isPending || unauthorized)
    return (
      <main
        className="flex min-h-dvh items-center justify-center gap-3 text-sm text-muted-foreground"
        role="status"
      >
        <LoaderCircle
          className="size-5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        Загружаем профиль
      </main>
    );
  if (query.isError)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <p role="alert" className="text-sm text-muted-foreground">
          Не удалось загрузить профиль
        </p>
        <Button onClick={() => void query.refetch()}>
          Попробовать ещё раз
        </Button>
      </main>
    );

  const user = query.data;
  return (
    <main className="min-h-dvh">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-5 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <Image src={logo} alt="" width={42} height={42} priority />
            <span className="text-[23px] font-extrabold tracking-[-1px]">
              waypoint
            </span>
          </div>
          <Button
            variant="ghost"
            disabled={exit.isPending || exit.isSuccess}
            onClick={() => exit.mutate()}
          >
            <LogOut aria-hidden="true" />
            {exit.isPending ? 'Выходим' : 'Выйти'}
          </Button>
        </div>
      </header>
      <section
        className="mx-auto max-w-5xl px-6 py-12 sm:py-18"
        aria-labelledby="profile-title"
      >
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
          Ваше пространство
        </p>
        <h1
          id="profile-title"
          className="font-display text-4xl tracking-tight sm:text-5xl"
        >
          Профиль
        </h1>
        <div className="mt-8 max-w-2xl rounded-2xl border border-border bg-card p-6 sm:p-9">
          <div className="mb-8 flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <UserRound className="size-6" aria-hidden="true" />
            </span>
            <h2 className="min-w-0 break-words text-xl font-bold">
              {user.name}
            </h2>
          </div>
          {!editing && (
            <Button
              variant="ghost"
              className="mb-6 h-9 px-3"
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              <Pencil aria-hidden="true" />
              Редактировать имя
            </Button>
          )}
          {editing && (
            <ProfileForm
              name={user.name}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                setSaved(true);
              }}
            />
          )}
          {saved && (
            <p role="status" className="mb-6 text-xs text-primary">
              Изменения сохранены
            </p>
          )}
          <dl className="space-y-5">
            <div>
              <dt className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                <Mail className="size-3.5" aria-hidden="true" />
                Email
              </dt>
              <dd className="break-all text-sm">{user.email}</dd>
            </div>
            <div>
              <dt className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                Дата регистрации
              </dt>
              <dd className="text-sm">
                {new Intl.DateTimeFormat('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'Europe/Moscow',
                })
                  .formatToParts(new Date(user.createdAt))
                  .filter((part) =>
                    ['day', 'month', 'year'].includes(part.type),
                  )
                  .map((part) => part.value)
                  .join(' ')}
              </dd>
            </div>
          </dl>
        </div>
        {exit.error && (
          <p role="alert" className="mt-5 text-sm text-destructive">
            {exit.error instanceof AuthError
              ? exit.error.message
              : 'Не удалось выйти, попробуйте ещё раз'}
          </p>
        )}
      </section>
    </main>
  );
}
