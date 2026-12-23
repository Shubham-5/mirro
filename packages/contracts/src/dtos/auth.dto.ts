import { z } from 'zod';
import { plainText } from './text';

const email = z.email().max(254).toLowerCase();

export const registerSchema = z.object({
  name: plainText(80),
  email,
  password: z.string().min(8).max(200),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1).max(200) });
export type LoginInput = z.infer<typeof loginSchema>;

export type UserProfile = { id: string; name: string; email: string };
export type AuthResponse = { token: string; user: UserProfile };

/** Contents of the signed login token. Roles are never stored here: they can change at any time. */
export const tokenPayloadSchema = z.object({ sub: z.uuid() });
export type TokenPayload = z.infer<typeof tokenPayloadSchema>;
