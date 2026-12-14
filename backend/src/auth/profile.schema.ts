import { z } from 'zod';

import { registrationSchema } from './registration.schema';

export const profileSchema = registrationSchema.pick({ name: true });
export type ProfileInput = z.infer<typeof profileSchema>;
