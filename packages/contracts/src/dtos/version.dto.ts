import { z } from 'zod';
import type { BoardObject } from './object.dto';
import { plainText } from './text';

export const createVersionSchema = z.object({ name: plainText(80) });

export type VersionSummary = {
  id: string;
  /** Null for versions saved automatically. */
  name: string | null;
  /** Name of the person who saved it, or null for automatic versions. */
  createdBy: string | null;
  createdAt: string;
  objectCount: number;
};

export type VersionDetails = VersionSummary & { objects: BoardObject[] };
