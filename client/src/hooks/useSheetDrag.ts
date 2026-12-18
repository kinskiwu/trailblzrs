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
  const dragRef = useRef<Drag | null>(null);

  const moveSheet = (offsetPx: number | null) => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    sheet.style.transform =
      offsetPx === null ? '' : `translateY(${offsetPx}px)`;
  };
  const distanceOf = (event: PointerEvent, { startY }: Drag) =>
    Math.max(0, event.clientY - startY);
  const endDrag = () => {
    dragRef.current = null;
    delete sheetRef.current?.dataset.dragging;
    moveSheet(null);
  };

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || (event.target as Element).closest('button'))
        return;
      dragRef.current = { startY: event.clientY, startedAt: Date.now() };
      event.currentTarget.setPointerCapture(event.pointerId);
      if (sheetRef.current) sheetRef.current.dataset.dragging = '';
    },
    onPointerMove: (event: PointerEvent) => {
      if (dragRef.current) moveSheet(distanceOf(event, dragRef.current));
    },
    onPointerUp: (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const duration = Date.now() - current.startedAt;
      if (closesOnRelease(distanceOf(event, current), duration)) {
        dragRef.current = null;
        onClose();
        return;
      }
      endDrag();
    },
    onPointerCancel: endDrag,
  };
};
