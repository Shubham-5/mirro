import type { ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'plain';

export type ButtonProps = ComponentProps<'button'> & { variant?: ButtonVariant };
