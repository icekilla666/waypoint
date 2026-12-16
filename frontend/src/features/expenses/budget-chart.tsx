'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatMoney } from '@/lib/money';
import type { BudgetSummary } from './budget.api';
import { expenseCategories } from './expenses.api';

export function BudgetChart({ summary }: { summary: BudgetSummary }) {
  const data = summary.categories.map((category) => ({
    category: category.category,
    label: expenseCategories[category.category],
    planned:
      category.plannedTotal === null ? null : Number(category.plannedTotal),
    actual: category.actualTotal === null ? null : Number(category.actualTotal),
  }));
  const hasPositiveAmount = data.some(
    (category) => (category.planned ?? 0) > 0 || (category.actual ?? 0) > 0,
  );
  if (!hasPositiveAmount)
    return (
      <p className="rounded-xl bg-secondary/40 px-5 py-10 text-center text-sm text-muted-foreground">
        Внесённые суммы равны нулю
      </p>
    );
  return (
    <div role="group" aria-label="Сравнение плана и факта по категориям">
      <div className="mb-5 flex flex-wrap gap-5 text-xs">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-accent" />
          План
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-primary" />
          Факт
        </span>
      </div>
      <div
        className="min-w-0"
        style={{ height: Math.max(220, data.length * 80 + 40) }}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={data}
            layout="vertical"
            accessibilityLayer
            margin={{ top: 4, right: 12, bottom: 4, left: 0 }}
          >
            <CartesianGrid
              horizontal={false}
              stroke="var(--color-border, #dedfd6)"
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tick={{
                fontSize: 10,
                fill: 'var(--color-muted-foreground, #636b64)',
              }}
              minTickGap={24}
              tickFormatter={(value: number) =>
                new Intl.NumberFormat('ru-RU', {
                  notation: 'compact',
                  maximumFractionDigits: 1,
                })
                  .format(value)
                  .replaceAll('.', '')
              }
            />
            <YAxis
              type="category"
              dataKey="label"
              width={105}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: 'var(--color-foreground, #222b26)' }}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: 'var(--color-secondary, #e3ede6)' }}
              content={({ active, payload }) => {
                const category = summary.categories.find(
                  (category) =>
                    category.category === payload?.[0]?.payload?.category,
                );
                if (!active || !category) return null;
                return (
                  <div className="max-w-xs rounded-xl border border-border bg-card p-4 text-xs shadow-lg">
                    <p className="font-bold">
                      {expenseCategories[category.category]}
                    </p>
                    <p className="mt-3">
                      План ·{' '}
                      {category.plannedTotal === null
                        ? 'Не внесён'
                        : formatMoney(category.plannedTotal, summary.currency)}
                    </p>
                    <p className="mt-2">
                      Факт ·{' '}
                      {category.actualTotal === null
                        ? 'Не внесён'
                        : formatMoney(category.actualTotal, summary.currency)}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="planned"
              name="План"
              fill="var(--color-accent, #d49b65)"
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
              isAnimationActive={false}
            />
            <Bar
              dataKey="actual"
              name="Факт"
              fill="var(--color-primary, #315c4c)"
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
        Суммы в {summary.currency}, точные значения и полнота данных приведены в
        таблице ниже
      </p>
    </div>
  );
}
