'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import logo from '@/assets/logo.png';
import { Button } from '@/components/ui/button';
import { AuthError, logout } from '@/features/auth/auth.api';

export function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const client = useQueryClient();
  const exit = useMutation({
    mutationFn: logout,
    retry: false,
    async onSuccess() {
      await client.cancelQueries();
      client.clear();
      router.replace('/login');
    },
  });
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-5">
        <Link
          href="/trips"
          aria-label="Waypoint — мои путешествия"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <Image src={logo} alt="" width={42} height={42} priority />
          <span className="text-[23px] font-extrabold tracking-[-1px]">
            waypoint
          </span>
        </Link>
        <nav
          aria-label="Основная навигация"
          className="order-3 flex w-full flex-wrap gap-5 text-xs font-semibold sm:order-none sm:w-auto"
        >
          {[
            { href: '/trips', label: 'Путешествия' },
            { href: '/cities', label: 'Города' },
            { href: '/favorites', label: 'Избранное' },
            { href: '/profile', label: 'Профиль' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={
                pathname === item.href || pathname.startsWith(`${item.href}/`)
                  ? 'page'
                  : undefined
              }
              className="rounded py-1 text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring aria-[current=page]:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <Button
          variant="ghost"
          disabled={exit.isPending || exit.isSuccess}
          onClick={() => exit.mutate()}
        >
          <LogOut aria-hidden="true" />
          {exit.isPending ? 'Выходим' : 'Выйти'}
        </Button>
      </div>
      {exit.error && (
        <p
          role="alert"
          className="mx-auto max-w-5xl px-6 pb-4 text-xs text-destructive"
        >
          {exit.error instanceof AuthError
            ? exit.error.message
            : 'Не удалось выйти, попробуйте ещё раз'}
        </p>
      )}
    </header>
  );
}
