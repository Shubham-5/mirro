import type { UserProfile } from '@mirro/contracts';
import type { Awareness } from 'y-protocols/awareness';
import type { Person, Point } from '../types';
import { CURSOR_COLORS, CURSOR_INTERVAL_MS } from './constants';

/** The same person gets the same colour on every screen. */
const colorFor = (userId: string) => {
  let sum = 0;
  for (const character of userId) sum = (sum * 31 + character.charCodeAt(0)) >>> 0;
  return CURSOR_COLORS[sum % CURSOR_COLORS.length]!;
};

/** Who is here and where they point. Never stored; it disappears when people leave. */
export class Presence {
  private lastSent = 0;
  private pending: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly awareness: Awareness,
    user: UserProfile,
  ) {
    awareness.setLocalState({
      userId: user.id,
      name: user.name,
      color: colorFor(user.id),
      cursor: null,
    });
  }

  /** Sends at most 25 positions a second, and always the last one. */
  moveCursor(cursor: Point | null): void {
    clearTimeout(this.pending);
    const wait = this.lastSent + CURSOR_INTERVAL_MS - performance.now();
    if (wait <= 0) return this.send(cursor);
    this.pending = setTimeout(() => this.send(cursor), wait);
  }

  others(): Person[] {
    const people: Person[] = [];
    this.awareness.getStates().forEach((state, clientId) => {
      if (clientId === this.awareness.clientID || typeof state.name !== 'string') return;
      people.push({ clientId, ...(state as Omit<Person, 'clientId'>) });
    });
    return people;
  }

  subscribe(listener: () => void): () => void {
    this.awareness.on('change', listener);
    return () => this.awareness.off('change', listener);
  }

  destroy(): void {
    clearTimeout(this.pending);
  }

  private send(cursor: Point | null): void {
    this.lastSent = performance.now();
    this.awareness.setLocalStateField('cursor', cursor);
  }
}
