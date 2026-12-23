import type { BoardObject } from '@mirro/contracts';
import { memo, useEffect, useState } from 'react';
import { useBoard } from '../../hooks/useBoard';
import { UPDATE_DELAY_MS } from './constants';
import type { ObjectItemProps } from './types';

/** A canvas is just pixels to a screen reader, so the same content is offered as a hidden list. */
export function ObjectList() {
  const { scene } = useBoard();
  const [objects, setObjects] = useState<BoardObject[]>([]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      timer = undefined;
      setObjects(scene.all());
    };
    update();
    const unsubscribe = scene.subscribe(() => {
      timer ??= setTimeout(update, UPDATE_DELAY_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [scene]);

  return (
    <ul aria-label="Board objects" className="sr-only">
      {objects.map((object) => (
        <ObjectItem key={object.id} id={object.id} type={object.type} text={object.text} />
      ))}
    </ul>
  );
}

const ObjectItem = memo(({ id, type, text }: ObjectItemProps) => (
  <li data-object-id={id} data-object-type={type}>
    {type}: {text || 'empty'}
  </li>
));
ObjectItem.displayName = 'ObjectItem';
