import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { ExpensesView } from '@/features/expenses/expenses-view';

export const metadata: Metadata = { title: 'Расходы | Waypoint' };

export default async function ExpensesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <ExpensesView id={id} />
    </AppShell>
  );
}
