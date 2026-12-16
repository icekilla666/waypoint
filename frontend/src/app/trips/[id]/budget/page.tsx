import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { BudgetView } from '@/features/expenses/budget-view';

export const metadata: Metadata = { title: 'Статистика бюджета | Waypoint' };

export default async function BudgetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <BudgetView id={id} />
    </AppShell>
  );
}
