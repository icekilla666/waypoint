export type MapPoint = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  number?: number;
  label?: string;
};

type DayActivity = {
  id: string;
  title: string;
  startTime: string | null;
  place: { name: string; latitude: number; longitude: number } | null;
};

export function dayMapPoints(activities: DayActivity[]): MapPoint[] {
  return activities.flatMap((activity, index) =>
    activity.place
      ? [
          {
            id: activity.id,
            name: activity.title,
            latitude: activity.place.latitude,
            longitude: activity.place.longitude,
            number: index + 1,
            label: [activity.place.name, activity.startTime]
              .filter(Boolean)
              .join(' · '),
          },
        ]
      : [],
  );
}

export function matchesDayRoute(
  day: {
    tripId: string;
    date: string;
    updatedAt: string;
    activities: DayActivity[];
  },
  route:
    | {
        tripId: string;
        date: string;
        updatedAt: string;
        stops: { id: string; latitude: number; longitude: number }[];
      }
    | undefined,
) {
  if (
    !route ||
    route.tripId !== day.tripId ||
    route.date !== day.date ||
    route.updatedAt !== day.updatedAt
  )
    return false;
  const points = dayMapPoints(day.activities);
  return (
    points.length === route.stops.length &&
    points.every((point, index) => {
      const stop = route.stops[index];
      return (
        stop?.id === point.id &&
        stop.latitude === point.latitude &&
        stop.longitude === point.longitude
      );
    })
  );
}
