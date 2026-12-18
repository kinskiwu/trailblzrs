import { useRef, type PointerEvent, type RefObject } from 'react';
import { closesOnRelease } from '../lib/sheetDrag';

interface Drag {
  startY: number;
  startedAt: number;
}

export const useSheetDrag = (
  sheetRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) => {
  const drag = useRef<Drag | null>(null);

  const moveSheet = (offsetPx: number | null) => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    sheet.style.transform =
      offsetPx === null ? '' : `translateY(${offsetPx}px)`;
  };
  const distanceOf = (event: PointerEvent, { startY }: Drag) =>
    Math.max(0, event.clientY - startY);
  const endDrag = () => {
    drag.current = null;
    delete sheetRef.current?.dataset.dragging;
    moveSheet(null);
  };

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || (event.target as Element).closest('button'))
        return;
      drag.current = { startY: event.clientY, startedAt: Date.now() };
      event.currentTarget.setPointerCapture(event.pointerId);
      if (sheetRef.current) sheetRef.current.dataset.dragging = '';
    },
    onPointerMove: (event: PointerEvent) => {
      if (drag.current) moveSheet(distanceOf(event, drag.current));
    },
    onPointerUp: (event: PointerEvent) => {
      const current = drag.current;
      if (!current) return;
      const duration = Date.now() - current.startedAt;
      if (closesOnRelease(distanceOf(event, current), duration)) {
        drag.current = null;
        onClose();
        return;
      }
      endDrag();
    },
    onPointerCancel: endDrag,
  };
};
