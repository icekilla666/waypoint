import type { Metadata } from 'next';

import AuthLayout from '@/components/auth-layout';
import { LoginForm } from '@/features/auth/login-form';

export const metadata: Metadata = { title: 'Войти | Waypoint' };

export default function LoginPage() {
  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
}
