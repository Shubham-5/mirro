import { useBoardUi } from '../../hooks/useBoard';
import { usePeople } from '../../hooks/usePeople';
import { toScreen } from '../../utils/camera';

export function Cursors() {
  const people = usePeople();
  const camera = useBoardUi((ui) => ui.camera);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {people.map((person) => {
        if (!person.cursor) return null;
        const { x, y } = toScreen(camera, person.cursor);
        return (
          <div
            key={person.clientId}
            data-testid="remote-cursor"
            className="absolute top-0 left-0 transition-transform duration-75 ease-linear"
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden>
              <path d="M1 1l5.5 17 3-7 7-2.5z" fill={person.color} stroke="white" />
            </svg>
            <span
              className="ml-3 rounded px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white"
              style={{ backgroundColor: person.color }}
            >
              {person.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
