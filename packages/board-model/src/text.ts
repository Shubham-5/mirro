import type * as Y from 'yjs';

/**
 * Turns `target` into `next` by editing only the part that differs.
 * Replacing the whole string instead would wipe out what someone else is typing.
 */
export function applyTextChange(target: Y.Text, next: string): void {
  const current = target.toString();
  if (current === next) return;

  const shortest = Math.min(current.length, next.length);
  let start = 0;
  while (start < shortest && current[start] === next[start]) start++;

  let end = 0;
  while (
    end < shortest - start &&
    current[current.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end++;
  }

  const removed = current.length - start - end;
  if (removed > 0) target.delete(start, removed);
  const inserted = next.slice(start, next.length - end);
  if (inserted) target.insert(start, inserted);
}
