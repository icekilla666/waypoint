import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { SharingView } from '@/features/sharing/sharing-view';

export const metadata: Metadata = { title: 'Участники путешествия | Waypoint' };

export default async function SharingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <SharingView id={id} />
    </AppShell>
  );
}
