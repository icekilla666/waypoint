import type { Metadata } from 'next';

import { Profile } from '@/features/auth/profile';

export const metadata: Metadata = { title: 'Профиль | Waypoint' };
export default function ProfilePage() {
  return <Profile />;
}
