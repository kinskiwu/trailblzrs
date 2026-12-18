import { useEffect, useRef, type RefObject } from 'react';

export const useDismissOnOutsidePress = (
  insideRef: RefObject<Element | null>,
  active: boolean,
  onDismiss: () => void,
) => {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    if (!active) return;
    const dismissOutside = (event: PointerEvent) => {
      if (!insideRef.current?.contains(event.target as Node)) {
        onDismissRef.current();
      }
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [insideRef, active]);
};
