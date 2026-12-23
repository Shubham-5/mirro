import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useBoard, useBoardUi } from './useBoard';

/** Notifications link to `?object=<id>`: shows that object with its comments. */
export function useLinkedObject(): void {
  const session = useBoard();
  const loaded = useBoardUi((ui) => ui.loaded);
  const [params, setParams] = useSearchParams();
  const objectId = params.get('object');

  useEffect(() => {
    if (!objectId || !loaded) return;
    const show = () => {
      if (!session.scene.get(objectId)) return;
      session.showObjects([objectId]);
      session.openComments(objectId);
      setParams({}, { replace: true });
    };
    show();
    // The copy on this device may be older than the object; then it arrives a moment later.
    return session.scene.subscribe(show);
  }, [session, loaded, objectId, setParams]);
}
