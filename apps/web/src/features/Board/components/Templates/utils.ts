import { findFreeSpot } from '@mirro/board-model';
import type { BoardSession } from '../../session/boardSession';
import type { Template } from './types';

/** Adds the template as one edit, so everyone sees it at once and one undo removes it. */
export function insertTemplate(session: BoardSession, template: Template): void {
  const origin = findFreeSpot(template, session.viewCenter(), session.scene.all());
  const endUndoStep = session.beginUndoStep();
  const ids: string[] = [];
  session.batch(() => {
    for (const { x = 0, y = 0, ...object } of template.objects) {
      ids.push(session.create({ ...object, x: origin.x + x, y: origin.y + y }));
    }
  });
  endUndoStep();
  session.showObjects(ids);
}
