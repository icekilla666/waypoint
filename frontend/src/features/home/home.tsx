'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Coins, MapPin, Plus, Users } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import positano from '@/assets/positano.jpg';
import { AppHeader } from '@/components/app-header';
import { SourceCredits } from '@/components/source-credits';
import { Button } from '@/components/ui/button';
import {
  AuthError,
  currentUserKey,
  getCurrentUser,
} from '@/features/auth/auth.api';

const features = [
  { icon: CalendarDays, title: 'План по дням', text: 'Города и события' },
  {
    icon: MapPin,
    title: 'Маршруты на карте',
    text: 'Расстояния и время в пути',
  },
  { icon: Coins, title: 'Бюджет поездки', text: 'Планы и расходы' },
  { icon: Users, title: 'Вместе с друзьями', text: 'Общий доступ к плану' },
];

export function Home() {
  const account = useQuery({
    queryKey: currentUserKey,
    queryFn: getCurrentUser,
    staleTime: 0,
    retry: false,
  });
  const user = account.isSuccess ? account.data : undefined;
  const guest =
    account.error instanceof AuthError && account.error.status === 401;
  const cities = user ? '/cities' : '/login?next=cities';

  return (
    <>
      <AppHeader name={user?.name} />
      <main>
        <section className="relative isolate overflow-hidden bg-[#f7ecdb]">
          <Image
            src={positano}
            alt=""
            fill
            preload
            sizes="100vw"
            placeholder="blur"
            className="-z-20 object-cover object-[68%_center] sm:object-[center_49%]"
          />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#fff8ebfa_0%,#fff5e3eb_37%,#fff5e300_76%)] sm:bg-[linear-gradient(90deg,#fff8edf2_0%,#fff5e6db_33%,#fff3df00_82%)] lg:bg-[linear-gradient(90deg,#fff8eddb_0%,#fff6e5b3_31%,#fff3df00_64%)]" />
          <div className="mx-auto max-w-[1392px] px-5 pt-9 pb-44 sm:px-8 sm:py-14 lg:py-[clamp(3.75rem,5vw,5.75rem)]">
            <h1 className="font-display text-[clamp(2rem,7.8vw,4.35rem)] leading-[1.03] font-bold tracking-[-0.04em] text-[#12382b] sm:text-[clamp(2.5rem,4.6vw,4.35rem)]">
              Планируй
              <br />
              свои путешествия
            </h1>
            <p className="mt-5 max-w-[26rem] text-base leading-snug font-medium text-[#36463c] sm:text-lg lg:text-xl">
              Собери маршрут по дням, выбери места и рассчитай бюджет поездки
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:gap-4">
              <Button asChild className="h-[52px] rounded-2xl px-6 text-[15px]">
                <Link href={user ? '/trips/new' : '/register?next=trips/new'}>
                  <Plus aria-hidden="true" />
                  Создать путешествие
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="h-[52px] rounded-2xl border border-primary/55 bg-background/85 px-6 text-[15px]"
              >
                <Link href={cities}>Исследовать направления</Link>
              </Button>
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-[1392px] px-5 pb-12 sm:px-8">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-5 py-7 sm:gap-6 lg:grid-cols-4 lg:py-8">
            {features.map(({ icon: Icon, title, text }) => (
              <li
                key={title}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 xl:gap-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary sm:size-12 xl:size-14">
                  <Icon
                    className="size-6 xl:size-7"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </span>
                <div>
                  <p className="text-sm font-extrabold xl:text-base">{title}</p>
                  <p className="mt-1 text-xs text-muted-foreground xl:text-sm">
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {account.isError && !guest && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 text-sm"
            >
              Не удалось загрузить профиль
              <Button variant="ghost" onClick={() => void account.refetch()}>
                Повторить
              </Button>
            </div>
          )}
          <SourceCredits>
            <p>
              Позитано ·{' '}
              <a
                href="https://unsplash.com/photos/a-view-of-a-town-on-the-edge-of-a-cliff-IuvZ3QXgwXQ"
                target="_blank"
                rel="noreferrer"
              >
                Kristijan Nikodinovski
              </a>{' '}
              ·{' '}
              <a
                href="https://unsplash.com/license"
                target="_blank"
                rel="noreferrer"
              >
                Unsplash License
              </a>
            </p>
          </SourceCredits>
        </div>
      </main>
    </>
  );
}
