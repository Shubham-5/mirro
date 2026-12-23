import { describe, expect, it } from 'vitest';
import {
  completeMention,
  stillMentioned,
  suggestPeople,
} from '../src/features/Board/components/Comments/components/CommentForm/utils';
import { splitMentions } from '../src/features/Board/components/Comments/components/CommentItem/utils';

const ann = { id: '1', name: 'Ann' };
const annLee = { id: '2', name: 'Ann Lee' };
const people = [ann, annLee, { id: '3', name: 'Bo Lee' }];
const suggest = (text: string) => suggestPeople(text, text.length, people).map(({ id }) => id);

describe('mentions', () => {
  it('suggests people by the start of any part of their name', () => {
    expect(suggest('hi @')).toEqual(['1', '2', '3']);
    expect(suggest('@ann')).toEqual(['1', '2']);
    expect(suggest('@lee')).toEqual(['2', '3']);
    expect(suggest('@Ann Lee ')).toEqual([]);
    expect(suggest('mail@ann')).toEqual([]);
    expect(suggest('no mention')).toEqual([]);
  });

  it('completes the name at the cursor and keeps the text after it', () => {
    expect(completeMention('hi @an, ok', 6, 'Ann Lee')).toEqual({
      text: 'hi @Ann Lee , ok',
      cursor: 12,
    });
  });

  it('forgets people whose name was removed again', () => {
    expect(stillMentioned('ask @Ann Lee', [annLee, annLee, people[2]!])).toEqual(['2']);
  });

  it('finds names in a comment, longest first', () => {
    const parts = splitMentions('ask @Ann Lee or @Ann, not a@b', ['Ann', 'Ann Lee']);
    expect(parts.filter((part) => part.isMention).map((part) => part.text)).toEqual([
      '@Ann Lee',
      '@Ann',
    ]);
    expect(parts.map((part) => part.text).join('')).toBe('ask @Ann Lee or @Ann, not a@b');
  });
});
