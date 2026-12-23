import type { BoardObject } from '@mirro/contracts';

export type ObjectItemProps = Pick<BoardObject, 'id' | 'type' | 'text'>;
