import { z } from 'zod';

export const tripRoleSchema = z.enum(['OWNER', 'EDITOR', 'VIEWER']);
export type TripRole = z.infer<typeof tripRoleSchema>;
export const tripRoleLabels = {
  OWNER: 'Owner',
  EDITOR: 'Editor',
  VIEWER: 'Viewer',
} as const;
export function canEditTrip(role: TripRole) {
  return role !== 'VIEWER';
}

export const roleNames = {
  OWNER: 'Владелец',
  EDITOR: 'Редактор',
  VIEWER: 'Наблюдатель',
};
