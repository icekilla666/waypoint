import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { FavoritesView } from '@/features/favorites/favorites-view';

export const metadata: Metadata = { title: 'Избранное | Waypoint' };

export default function FavoritesPage() {
  return (
    <AppShell>
      <FavoritesView />
    </AppShell>
  );
}
