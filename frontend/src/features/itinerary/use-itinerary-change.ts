'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tripKeys } from '@/features/trips/trips.api';
import { useTripAuthError } from '@/features/trips/use-trip-auth-error';
import { changeItinerary, type ItineraryCommand } from './itinerary.api';

export function useItineraryChange(
  tripId: string,
  onSaved: (command: ItineraryCommand) => void,
) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({
      command,
      version,
    }: {
      command: ItineraryCommand;
      version: string;
    }) => changeItinerary({ id: tripId, updatedAt: version }, command),
    retry: false,
    async onSuccess(result, { command }) {
      await client.cancelQueries({ queryKey: tripKeys.all });
      client.setQueryData(tripKeys.itinerary(tripId), result);
      await client.invalidateQueries({
        queryKey: tripKeys.all,
        predicate: (query) => query.queryKey[1] !== 'itinerary',
      });
      onSaved(command);
    },
  });
  useTripAuthError(mutation.error);
  return mutation;
}
