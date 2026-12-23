import { describe, expect, it } from 'vitest';
import { can, strongestRole } from '../src';

describe('roles', () => {
  it('lets each role do exactly what it should', () => {
    const allowed = (role: Parameters<typeof can>[0]) => [
      can(role, 'board:view'),
      can(role, 'board:comment'),
      can(role, 'board:edit'),
      can(role, 'board:manage'),
    ];
    expect(allowed('owner')).toEqual([true, true, true, true]);
    expect(allowed('editor')).toEqual([true, true, true, false]);
    expect(allowed('commenter')).toEqual([true, true, false, false]);
    expect(allowed('viewer')).toEqual([true, false, false, false]);
    expect(allowed(null)).toEqual([false, false, false, false]);
  });

  it('picks the strongest of several roles', () => {
    expect(strongestRole(['viewer', 'editor', null])).toBe('editor');
    expect(strongestRole([null, undefined])).toBeNull();
  });
});
