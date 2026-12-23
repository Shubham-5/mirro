import { ROLES } from '@mirro/contracts';
import { customType, pgEnum, timestamp } from 'drizzle-orm/pg-core';

/** Column types shared by several entities. */

export const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => 'bytea',
  toDriver: (value) => Buffer.from(value),
  fromDriver: (value) => new Uint8Array(value),
});

export const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const role = pgEnum('role', ROLES);
