import type { CreateObjectInput } from '@mirro/contracts';

/** Positions count from the top-left corner of the template. */
export type Template = {
  name: string;
  hint: string;
  w: number;
  h: number;
  objects: CreateObjectInput[];
};

export type TemplatesProps = { onClose: () => void };
