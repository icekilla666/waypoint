'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { TripError } from './trips.api';

export function useTripAuthError(error: Error | null) {
  const router = useRouter();
  const client = useQueryClient();
  const unauthorized = error instanceof TripError && error.status === 401;
  useEffect(() => {
    if (unauthorized) {
      client.clear();
      router.replace('/login');
    }
  }, [unauthorized, client, router]);
}
