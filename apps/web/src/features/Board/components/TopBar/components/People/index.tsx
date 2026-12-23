import { usePeople } from '../../../../hooks/usePeople';
import { MOST_FACES } from './constants';

export function People() {
  const people = usePeople();
  // Someone with two tabs open is still one person.
  const unique = [...new Map(people.map((person) => [person.userId, person])).values()];
  if (unique.length === 0)
    return <span className="py-1 text-sm text-muted max-sm:hidden">Only you here</span>;
  return (
    <ul aria-label="People on this board" className="flex -space-x-1.5">
      {unique.slice(0, MOST_FACES).map((person) => (
        <li
          key={person.userId}
          title={person.name}
          className="grid size-8 place-content-center rounded-full border-2 border-white text-xs font-bold text-white"
          style={{ backgroundColor: person.color }}
        >
          {person.name.slice(0, 2).toUpperCase()}
        </li>
      ))}
      {unique.length > MOST_FACES && (
        <li className="grid size-8 place-content-center rounded-full border-2 border-white bg-ink text-xs font-bold text-white">
          +{unique.length - MOST_FACES}
        </li>
      )}
    </ul>
  );
}
