import { schema, type Database } from '@mirro/db';
import { eq } from 'drizzle-orm';

const { users } = schema;

export type NewUser = { name: string; email: string; passwordHash: string };

/** Returns null when the email is already taken. */
export async function insertUser(db: Pick<Database, 'insert'>, user: NewUser) {
  const [row] = await db.insert(users).values(user).onConflictDoNothing().returning();
  return row ?? null;
}

export async function findUserByEmail(db: Pick<Database, 'select'>, email: string) {
  const [row] = await db.select().from(users).where(eq(users.email, email));
  return row ?? null;
}

export async function findUserById(db: Database, id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id));
  return row ?? null;
}
