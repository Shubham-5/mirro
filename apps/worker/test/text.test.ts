import { expect, it } from 'vitest';
import { clip } from '../src/jobs/text';

it('shortens long text without cutting an emoji in half', () => {
  expect(clip('short', 5)).toBe('short');
  expect(clip('too long', 6)).toBe('too l…');
  expect(clip('abc😀def', 5)).toBe('abc…');
  expect(clip('abc😀def', 6)).toBe('abc😀…');
});
