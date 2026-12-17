import { z } from 'zod';
import { registrationSchema } from '../auth/registration.schema';

export const MAX_TRIP_PARTICIPANTS = 20;
export const invitationSchema = z.strictObject({
  email: registrationSchema.shape.email,
  role: z.enum(['EDITOR', 'VIEWER']),
  updatedAt: z.iso.datetime(),
});
export const invitationVersionSchema = z.strictObject({
  updatedAt: z.iso.datetime(),
});
export const invitationTokenSchema = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export type InvitationInput = z.infer<typeof invitationSchema>;
export const memberRoleSchema = z.strictObject({
  role: z.enum(['EDITOR', 'VIEWER']),
  updatedAt: z.iso.datetime(),
});
