import { z } from 'zod';

export const OBJECT_TYPES = ['sticky', 'rect', 'ellipse', 'text', 'connector', 'frame'] as const;
export const objectTypeSchema = z.enum(OBJECT_TYPES);
export type ObjectType = z.infer<typeof objectTypeSchema>;

const coordinate = z.number().min(-1e7).max(1e7);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a colour such as #ffd966');
const objectId = z.string().min(1).max(64);

const editableFields = {
  x: coordinate,
  y: coordinate,
  /** Connectors may have a negative width or height: they run from (x, y) to (x + w, y + h). */
  w: coordinate,
  h: coordinate,
  text: z.string().max(10_000),
  color,
  /** Stacking order. Higher is drawn on top. */
  z: z.number(),
  /** Connectors only: ids of the objects each end is attached to. */
  from: objectId.nullable(),
  to: objectId.nullable(),
};

export const createObjectSchema = z
  .object({ type: objectTypeSchema })
  .extend(z.object(editableFields).partial().shape);
export type CreateObjectInput = z.infer<typeof createObjectSchema>;

export const patchObjectSchema = z.object(editableFields).partial();
export type PatchObjectInput = z.infer<typeof patchObjectSchema>;

export type BoardObject = {
  id: string;
  type: ObjectType;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  z: number;
  from: string | null;
  to: string | null;
};
