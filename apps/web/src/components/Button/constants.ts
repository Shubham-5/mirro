import type { ButtonVariant } from './types';

export const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-white hover:bg-ink/85',
  plain: 'border border-line bg-white hover:bg-paper',
};
