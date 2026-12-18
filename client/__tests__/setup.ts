import '@testing-library/jest-dom';
import { cleanup } from '@testing-library/react';
import 'react-intersection-observer/test-utils';
import { TextEncoder, TextDecoder } from 'util';

// Ensure TextEncoder and TextDecoder are available in tests
global.TextEncoder = TextEncoder as typeof global.TextEncoder;
global.TextDecoder = TextDecoder as typeof global.TextDecoder;

// jsdom does not implement scrolling
Element.prototype.scrollIntoView = jest.fn();

// jsdom has no matchMedia: report the wide layout
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

// jsdom has no PointerEvent or pointer capture: a MouseEvent carries the coordinates
class TestPointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
  }
}
window.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent;
Element.prototype.setPointerCapture = jest.fn();

// Clean up the DOM after each test to avoid side effects
afterEach(() => cleanup());
