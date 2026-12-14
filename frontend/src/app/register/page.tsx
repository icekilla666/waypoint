import type { Metadata } from 'next';

import AuthLayout from '@/components/auth-layout';
import { RegistrationForm } from '@/features/auth/registration-form';

export const metadata: Metadata = { title: 'Создать аккаунт | Waypoint' };

export default function RegisterPage() {
  return (
    <AuthLayout>
      <RegistrationForm />
    </AuthLayout>
  );
}
