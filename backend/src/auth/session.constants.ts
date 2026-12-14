export const SESSION_COOKIE = 'waypoint_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;
