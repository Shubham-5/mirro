import { Maximize, Minus, Plus } from 'lucide-react';
import { useBoard, useBoardUi } from '../../hooks/useBoard';
import { zoomAt } from '../../utils/camera';
import { ZOOM_STEP } from './constants';

export function ZoomControls() {
  const session = useBoard();
  const zoom = useBoardUi((ui) => ui.camera.zoom);

  const zoomBy = (factor: number) => {
    const middle = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    session.ui.setState(({ camera }) => ({ camera: zoomAt(camera, middle, factor) }));
  };

  const buttonClass = 'rounded p-2 hover:bg-paper';
  return (
    <div className="absolute right-3 bottom-4 hidden items-center rounded-lg border border-line bg-white p-1 shadow-sm md:flex">
      <button
        type="button"
        aria-label="Zoom out"
        className={buttonClass}
        onClick={() => zoomBy(1 / ZOOM_STEP)}
      >
        <Minus size={16} aria-hidden />
      </button>
      <span className="w-12 text-center text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
      <button
        type="button"
        aria-label="Zoom in"
        className={buttonClass}
        onClick={() => zoomBy(ZOOM_STEP)}
      >
        <Plus size={16} aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Show everything"
        title="Show everything"
        className={buttonClass}
        onClick={() => session.zoomToContent()}
      >
        <Maximize size={16} aria-hidden />
      </button>
    </div>
  );
}
