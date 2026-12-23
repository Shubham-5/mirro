import { hash, verify } from '@node-rs/argon2';
import { NO_PASSWORD } from '../constants/auth';

export const hashPassword = (password: string) => hash(password);

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  return storedHash !== NO_PASSWORD && verify(storedHash, password);
}
