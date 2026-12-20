'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import logo from '@/assets/logo.png';
import { Button } from '@/components/ui/button';
import { AuthError, logout } from '@/features/auth/auth.api';

export function AppHeader({ name }: { name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const client = useQueryClient();
  const exploring =
    pathname === '/cities' ||
    pathname.startsWith('/places/') ||
    /^\/trips\/[^/]+\/places/.test(pathname);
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
    <header className="border-b border-border/60 bg-background">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-5 sm:px-8">
        <Link
          href="/trips"
          aria-label="Waypoint — мои путешествия"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <Image src={logo} alt="" width={42} height={42} priority />
          <span className="font-display text-[28px] font-bold tracking-[-1.2px] text-primary">
            waypoint
          </span>
        </Link>
        <nav
          aria-label="Основная навигация"
          className="order-3 flex w-full flex-wrap gap-1 text-xs font-semibold sm:order-none sm:w-auto"
        >
          {[
            { href: '/trips', label: 'Мои путешествия' },
            { href: '/cities', label: 'Исследовать' },
            { href: '/favorites', label: 'Избранное' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={
                (
                  item.href === '/cities'
                    ? exploring
                    : !exploring &&
                      (pathname === item.href ||
                        pathname.startsWith(`${item.href}/`))
                )
                  ? 'page'
                  : undefined
              }
              className="rounded-full px-4 py-2.5 text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring aria-[current=page]:bg-secondary aria-[current=page]:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/profile"
          aria-label="Мой профиль"
          className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-secondary font-display text-lg font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:ml-0"
        >
          {name.trim().charAt(0).toLocaleUpperCase('ru-RU')}
        </Link>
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
