import type { BoardPerson } from '@mirro/contracts';
import { MOST_SUGGESTIONS } from './constants';

/** An "@" at the start or after a space, and what was typed after it up to the cursor. */
const UNFINISHED_MENTION = /(?:^|\s)@([^@\n]{0,80})$/;

/** People matching the name being typed at the cursor. Empty when no mention is being typed. */
export function suggestPeople(text: string, cursor: number, people: BoardPerson[]): BoardPerson[] {
  const typed = UNFINISHED_MENTION.exec(text.slice(0, cursor))?.[1]?.toLowerCase();
  if (typed === undefined) return [];
  return people
    .filter(({ name }) => ` ${name.toLowerCase()}`.includes(` ${typed}`))
    .slice(0, MOST_SUGGESTIONS);
}

/** Replaces the name being typed at the cursor with the full name. */
export function completeMention(text: string, cursor: number, name: string) {
  const before = `${text.slice(0, text.lastIndexOf('@', cursor - 1))}@${name} `;
  return { text: before + text.slice(cursor), cursor: before.length };
}

/** Those picked from the list whose name was not removed from the text afterwards. */
export const stillMentioned = (text: string, picked: BoardPerson[]): string[] => [
  ...new Set(picked.filter(({ name }) => text.includes(`@${name}`)).map(({ id }) => id)),
];
