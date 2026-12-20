'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import {
  AuthError,
  currentUserKey,
  getCurrentUser,
} from '@/features/auth/auth.api';
import { AppHeader } from './app-header';
import { Button } from './ui/button';

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: currentUserKey,
    queryFn: getCurrentUser,
    staleTime: 0,
    retry: false,
  });
  const unauthorized =
    query.error instanceof AuthError && query.error.status === 401;
  useEffect(() => {
    if (unauthorized) {
      client.clear();
      router.replace('/login');
    }
  }, [unauthorized, client, router]);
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
        Загрузка
      </main>
    );
  if (query.isError)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <p role="alert" className="text-sm text-muted-foreground">
          Не удалось загрузить данные аккаунта
        </p>
        <Button onClick={() => void query.refetch()}>
          Попробовать ещё раз
        </Button>
      </main>
    );
  return (
    <main className="min-h-dvh">
      <AppHeader name={query.data.name} />
      {children}
    </main>
  );
}
