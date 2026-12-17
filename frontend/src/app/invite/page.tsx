import type { Metadata } from 'next';
import AuthLayout from '@/components/auth-layout';
import { InvitationView } from '@/features/sharing/invitation-view';

export const metadata: Metadata = {
  title: 'Приглашение в путешествие | Waypoint',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function InvitePage() {
  return (
    <AuthLayout>
      <InvitationView />
    </AuthLayout>
  );
}
