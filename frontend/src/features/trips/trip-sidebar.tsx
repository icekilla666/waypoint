import { ArrowUpRight, Crown, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { expenseCategories } from '@/features/expenses/expenses.api';
import { formatMoney } from '@/lib/money';
import type { TripOverview } from './overview.api';
import { roleNames } from './trip-role';

function Budget({ trip }: { trip: TripOverview }) {
  const { budget, currency, expenses } = trip;
  const { actualTotal, plannedTotal, remainingActual } = expenses;
  const money = (value: string) => formatMoney(value, currency);
  const spent =
    actualTotal !== null && budget !== null && Number(budget) > 0
      ? Math.min(100, (Number(actualTotal) / Number(budget)) * 100)
      : null;
  const over = remainingActual?.startsWith('-');
  const categories = expenses.categories.filter(
    (item) => item.actualTotal !== null,
  );
  return (
    <section className="min-w-0 rounded-3xl bg-card p-5 shadow-[0_3px_16px_#222b260a]">
      <h2 className="text-lg font-extrabold">
        <Link
          className="flex items-center justify-between gap-2 hover:text-primary"
          href={'/trips/' + trip.id + '/budget'}
        >
          Бюджет поездки{' '}
          <ArrowUpRight aria-hidden="true" className="size-5 text-primary" />
        </Link>
      </h2>
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Общий бюджет</dt>
          <dd className="mt-1 text-xl font-extrabold wrap-anywhere">
            {budget !== null ? money(budget) : 'Не указан'}
          </dd>
        </div>
        {plannedTotal !== null && (
          <div className="flex flex-wrap justify-between gap-1">
            <dt>В плане</dt>
            <dd className="font-bold">{money(plannedTotal)}</dd>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-1">
          <dt>Потрачено</dt>
          <dd className="font-bold">
            {actualTotal !== null ? money(actualTotal) : 'Нет данных'}
          </dd>
        </div>
      </dl>
      {spent !== null && (
        <div
          aria-hidden="true"
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className={`h-full rounded-full ${over ? 'bg-destructive' : 'bg-primary'}`}
            style={{ width: spent + '%' }}
          />
        </div>
      )}
      {remainingActual !== null && (
        <p
          className={`mt-2 text-xs font-bold wrap-anywhere ${over ? 'text-destructive' : 'text-primary'}`}
        >
          {over ? 'Сверх бюджета' : 'Осталось'} ·{' '}
          {money(remainingActual.replace(/^-/, ''))}
        </p>
      )}
      {categories.length > 0 && (
        <ul className="mt-4 space-y-2 border-t pt-4 text-xs">
          {categories.map(
            (item) =>
              item.actualTotal !== null && (
                <li
                  key={item.category}
                  className="flex flex-wrap justify-between gap-1"
                >
                  <span className="text-muted-foreground">
                    {expenseCategories[item.category]}
                  </span>
                  <span className="font-semibold">
                    {money(item.actualTotal)}
                  </span>
                </li>
              ),
          )}
        </ul>
      )}
      {expenses.actualKnown < expenses.total && (
        <p className="mt-3 text-xs text-muted-foreground">
          Факт указан для {expenses.actualKnown} из {expenses.total} расходов
        </p>
      )}
    </section>
  );
}

export function TripSidebar({ trip }: { trip: TripOverview }) {
  const href = '/trips/' + trip.id + '/sharing';
  return (
    <aside className="grid min-w-0 content-start items-start gap-5 sm:grid-cols-2 xl:grid-cols-1">
      <Budget trip={trip} />
      <section className="min-w-0 rounded-3xl bg-card p-5 shadow-[0_3px_16px_#222b260a]">
        <h2 className="text-lg font-extrabold">
          <Link
            href={href}
            className="flex items-center justify-between gap-2 hover:text-primary"
          >
            Участники ({trip.members.length}){' '}
            <ArrowUpRight aria-hidden="true" className="size-5 text-primary" />
          </Link>
        </h2>
        <ul className="mt-4 space-y-3">
          {trip.members.slice(0, 4).map((member) => (
            <li key={member.id} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-primary"
              >
                {Array.from(member.name)[0]?.toLocaleUpperCase('ru')}
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <span className="truncate">{member.name}</span>
                  {member.role === 'OWNER' && (
                    <Crown
                      aria-hidden="true"
                      className="size-4 shrink-0 text-accent"
                    />
                  )}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {roleNames[member.role]}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {trip.members.length > 4 && (
          <Link
            href={href}
            className="mt-4 block text-sm font-bold text-primary hover:underline"
          >
            Все участники
          </Link>
        )}
        {trip.role === 'OWNER' && trip.members.length < 20 && (
          <Link
            href={href}
            className="mt-5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-secondary px-3 text-sm font-bold text-primary hover:bg-primary hover:text-white"
          >
            <UserPlus aria-hidden="true" className="size-4" />
            Пригласить
          </Link>
        )}
      </section>
    </aside>
  );
}
