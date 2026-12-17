'use client';

import Link from 'next/link';
import { useSyncExternalStore, type ReactNode } from 'react';
import { authSwitchHref } from '@/features/sharing/invitation-link';

function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback);
  window.addEventListener('popstate', callback);
  return () => {
    window.removeEventListener('hashchange', callback);
    window.removeEventListener('popstate', callback);
  };
}

export function AuthSwitchLink({
  href,
  children,
  className,
}: {
  href: '/login' | '/register';
  children: ReactNode;
  className?: string;
}) {
  const destination = useSyncExternalStore(
    subscribe,
    () => authSwitchHref(href, window.location.search, window.location.hash),
    () => href,
  );
  return (
    <Link href={destination} className={className}>
      {children}
    </Link>
  );
}
