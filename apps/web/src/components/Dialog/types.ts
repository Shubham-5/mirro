import type { ReactNode } from 'react';

export type DialogProps = { title: string; onClose: () => void; children: ReactNode };
