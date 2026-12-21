'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, Menu, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import logo from '@/assets/logo.png';
import { Button } from '@/components/ui/button';
import { AuthError, logout } from '@/features/auth/auth.api';

const navigation = [
  { href: '/', label: 'Главная' },
  { href: '/cities', label: 'Направления' },
  { href: '/trips', label: 'Мои путешествия' },
  { href: '/favorites', label: 'Избранное' },
];

export function AppHeader({ name }: { name?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const active =
    pathname.startsWith('/places/') || /^\/trips\/[^/]+\/places/.test(pathname)
      ? '/cities'
      : '/' + pathname.split('/')[1];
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
    <header className="relative z-10 bg-background">
      <div className="mx-auto flex max-w-[1392px] flex-wrap items-center justify-between gap-x-2 px-4 py-3 sm:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/"
          aria-label="Waypoint — главная"
          onClick={() => setOpen(false)}
          className="flex w-fit items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <Image
            src={logo}
            alt=""
            width={42}
            height={42}
            priority
            className="size-9 sm:size-11"
          />
          <span className="font-display text-[23px] font-bold tracking-[-1px] text-primary sm:text-[30px]">
            waypoint
          </span>
        </Link>
        <nav
          id="navigation"
          aria-label="Основная навигация"
          className={`order-3 mt-3 w-full flex-col gap-1 text-sm font-semibold lg:order-none lg:mt-0 lg:flex lg:w-auto lg:flex-row ${open ? 'flex' : 'hidden'}`}
        >
          {navigation.map(({ href, label }) => (
            <Link
              key={href}
              href={
                name || href === '/' ? href : '/login?next=' + href.slice(1)
              }
              onClick={() => setOpen(false)}
              aria-current={active === href ? 'page' : undefined}
              className="rounded-2xl px-4 py-3 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-secondary aria-[current=page]:text-primary xl:px-5"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 justify-self-end sm:gap-3">
          {name ? (
            <>
              <Link
                href="/profile"
                aria-label="Мой профиль"
                className="flex size-10 items-center justify-center rounded-full bg-secondary font-display text-lg font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {name.trim().charAt(0).toLocaleUpperCase('ru-RU')}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label={exit.isPending ? 'Выходим' : 'Выйти'}
                title="Выйти"
                disabled={exit.isPending || exit.isSuccess}
                onClick={() => exit.mutate()}
              >
                <LogOut aria-hidden="true" />
              </Button>
            </>
          ) : (
            <Button asChild className="h-10 rounded-full px-4 sm:px-6">
              <Link href="/login">Войти</Link>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-controls="navigation"
            aria-expanded={open}
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            onClick={() => setOpen(!open)}
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </Button>
        </div>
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
