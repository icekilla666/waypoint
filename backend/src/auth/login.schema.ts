import { registrationSchema } from './registration.schema';

export const loginSchema = registrationSchema.pick({
  email: true,
  password: true,
});
export type LoginInput = { email: string; password: string };
