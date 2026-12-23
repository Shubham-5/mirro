export type TextPart = { text: string; isMention: boolean };

/** Cuts a comment into plain text and the "@Name" parts, to show those in bold. */
export function splitMentions(text: string, names: string[]): TextPart[] {
  // Longest first, so that "@Ann Lee" is not taken for "@Ann".
  const longestFirst = [...names].sort((a, b) => b.length - a.length);
  const parts: TextPart[] = [];
  let plainStart = 0;
  let at = text.indexOf('@');
  while (at !== -1) {
    const name = longestFirst.find((candidate) => text.startsWith(candidate, at + 1));
    if (name) {
      if (at > plainStart) parts.push({ text: text.slice(plainStart, at), isMention: false });
      plainStart = at + 1 + name.length;
      parts.push({ text: text.slice(at, plainStart), isMention: true });
    }
    at = text.indexOf('@', at + 1);
  }
  if (plainStart < text.length) parts.push({ text: text.slice(plainStart), isMention: false });
  return parts;
}
