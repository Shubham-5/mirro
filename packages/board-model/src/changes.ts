import type { AppliedChange, BoardChanges, PatchObjectInput } from '@mirro/contracts';
import type * as Y from 'yjs';
import { createObject, deleteObjects, getObjects, readObject, updateObject } from './objects';

/** Makes all changes as one edit. Objects deleted in the meantime are skipped. */
export function applyChanges(doc: Y.Doc, changes: BoardChanges, origin?: unknown): AppliedChange[] {
  const applied: AppliedChange[] = [];
  doc.transact(() => {
    for (const { id, patch } of changes.update) {
      const current = find(doc, id);
      if (!current) continue;
      const before = pick(current, Object.keys(patch) as Field[]);
      updateObject(doc, id, patch, origin);
      applied.push({ id, before, after: patch });
    }
    for (const object of changes.create) {
      createObject(doc, object, origin);
      applied.push({ id: object.id, before: null, after: { text: object.text ?? '' } });
    }
  }, origin);
  return applied;
}

/**
 * Takes an edit back, but keeps what people did after it: a field someone changed again stays as
 * it is, and so does a created object whose text someone rewrote.
 */
export function undoChanges(doc: Y.Doc, applied: AppliedChange[], origin?: unknown): void {
  doc.transact(() => {
    for (const { id, before, after } of applied) {
      const current = find(doc, id);
      if (!current) continue;
      if (before === null) {
        if (current.text === after.text) deleteObjects(doc, [id], origin);
        continue;
      }
      const untouched = (Object.keys(before) as Field[]).filter(
        (field) => current[field] === after[field],
      );
      updateObject(doc, id, pick(before, untouched), origin);
    }
  }, origin);
}

type Field = keyof PatchObjectInput;

function find(doc: Y.Doc, id: string) {
  const fields = getObjects(doc).get(id);
  return fields ? readObject(id, fields) : null;
}

const pick = (source: PatchObjectInput, fields: Field[]): PatchObjectInput =>
  Object.fromEntries(fields.map((field) => [field, source[field]]));
