import { useEffect, useState } from 'react';
import { useBoard } from './useBoard';

/** Everyone else on the board right now. */
export function usePeople() {
  const { presence } = useBoard();
  const [people, setPeople] = useState(() => presence.others());

  useEffect(() => {
    const update = () => setPeople(presence.others());
    update();
    return presence.subscribe(update);
  }, [presence]);

  return people;
}
