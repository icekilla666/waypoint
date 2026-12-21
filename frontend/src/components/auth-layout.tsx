import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Compass, Route } from 'lucide-react';

import logo from '@/assets/logo.png';
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-primary p-14 text-white lg:flex lg:flex-col lg:justify-between xl:p-20">
        <Link
          href="/"
          aria-label="Waypoint — главная"
          className="relative z-10 flex w-fit items-center gap-3"
        >
          <Image src={logo} alt="" width={48} height={48} priority />
          <span className="text-2xl font-extrabold tracking-[-1px]">
            waypoint
          </span>
        </Link>
        <div
          className="pointer-events-none absolute -left-52 top-1/4 size-[42rem] rounded-full border border-white/10"
          aria-hidden="true"
        >
          <div className="absolute inset-20 rounded-full border border-white/10" />
          <div className="absolute inset-40 rounded-full border border-white/10" />
        </div>
        <div className="relative z-10 my-20 max-w-96">
          <Compass
            className="mb-9 size-12 text-[#e2bd98]"
            strokeWidth={1}
            aria-hidden="true"
          />
          <h2 className="font-display text-5xl leading-[1.13] tracking-[-0.035em] xl:text-6xl">
            Впереди столько
            <br />
            <span className="italic text-[#e2bd98]">новых мест</span>
          </h2>
          <p className="mt-6 max-w-72 text-sm leading-7 text-white/80">
            И дорог, которые станут вашими
            <br />
            Путешествуйте в своём ритме
          </p>
        </div>
        <p className="relative z-10 flex items-center gap-3 text-[11px] text-white/75">
          <Route className="size-4 text-[#e2bd98]" aria-hidden="true" />
          Каждый маршрут начинается с первого шага
        </p>
      </aside>
      <section className="flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-12 lg:px-16">
        <Link
          href="/"
          aria-label="Waypoint — главная"
          className="mb-10 flex items-center gap-2.5 lg:hidden"
        >
          <Image src={logo} alt="" width={42} height={42} priority />
          <span className="text-[23px] font-extrabold tracking-[-1px]">
            waypoint
          </span>
        </Link>
        <div className="w-full max-w-[25rem]">{children}</div>
      </section>
    </main>
  );
}
