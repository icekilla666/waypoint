import type { Activity } from './itinerary.api';

export function moveActivity(
  activities: Activity[],
  id: string,
  date: string,
  index: number,
) {
  const active = activities.find((activity) => activity.id === id);
  if (!active) return activities;
  const target = activities.filter(
    (activity) => activity.date === date && activity.id !== id,
  );
  target.splice(Math.max(0, Math.min(index, target.length)), 0, {
    ...active,
    date,
  });
  const positions = new Map<string, number>();
  return [
    ...activities.filter(
      (activity) => activity.id !== id && activity.date !== date,
    ),
    ...target,
  ]
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((activity) => {
      const position = positions.get(activity.date) ?? 0;
      positions.set(activity.date, position + 1);
      return { ...activity, position };
    });
}
