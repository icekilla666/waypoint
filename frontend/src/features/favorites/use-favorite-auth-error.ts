'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { FavoriteError } from './favorites.api';

export function useFavoriteAuthError(error: Error | null) {
  const client = useQueryClient();
  const router = useRouter();
  const unauthorized = error instanceof FavoriteError && error.status === 401;
  useEffect(() => {
    if (unauthorized) {
      client.clear();
      router.replace('/login');
    }
  }, [unauthorized, client, router]);
}
