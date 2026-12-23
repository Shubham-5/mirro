import type { AuthResponse, LoginInput, RegisterInput, UserProfile } from '@mirro/contracts';
import type { AppDependencies } from '../app';
import { conflict, unauthorized } from '../errors/http-error';
import { insertWorkspace } from '../repositories/workspace.repository';
import { hashPassword, verifyPassword } from '../utils/password.util';
import { findUserByEmail, findUserById, insertUser } from '../repositories/user.repository';

type Dependencies = Pick<AppDependencies, 'db' | 'tokens'>;

const toProfile = ({ id, name, email }: UserProfile): UserProfile => ({ id, name, email });

export async function register(
  { db, tokens }: Dependencies,
  input: RegisterInput,
): Promise<AuthResponse> {
  const passwordHash = await hashPassword(input.password);
  const user = await db.transaction(async (tx) => {
    const created = await insertUser(tx, { name: input.name, email: input.email, passwordHash });
    if (!created) throw conflict('An account with this email already exists');
    // Everyone starts with a workspace, so the first screen is never empty.
    await insertWorkspace(tx, `${created.name}'s workspace`, created.id);
    return created;
  });
  return { token: await tokens.sign(user.id), user: toProfile(user) };
}

export async function login(
  { db, tokens }: Dependencies,
  input: LoginInput,
): Promise<AuthResponse> {
  const user = await findUserByEmail(db, input.email);
  if (!user || !(await verifyPassword(user.passwordHash, input.password))) {
    throw unauthorized('Wrong email or password');
  }
  return { token: await tokens.sign(user.id), user: toProfile(user) };
}

export async function getProfile({ db }: Dependencies, userId: string): Promise<UserProfile> {
  const user = await findUserById(db, userId);
  if (!user) throw unauthorized();
  return toProfile(user);
}
