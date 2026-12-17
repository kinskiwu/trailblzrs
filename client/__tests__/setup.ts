import '@testing-library/jest-dom';
import { cleanup } from '@testing-library/react';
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

// Clean up the DOM after each test to avoid side effects
afterEach(() => cleanup());
