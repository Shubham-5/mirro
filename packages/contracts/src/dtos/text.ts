import { z } from 'zod';

/** Text typed by a person and stored in Postgres, which cannot store the zero character. */
export const plainText = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLength)
    .refine((value) => !value.includes('\0'), 'Contains a character that cannot be stored');
