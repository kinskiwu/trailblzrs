import { fireEvent, render, screen } from '@testing-library/react';
import UpdatePrompt from '../src/components/UpdatePrompt';

const mockUpdateServiceWorker = jest.fn(() => Promise.resolve());
let mockUpdateWaiting = true;

jest.mock(
  'virtual:pwa-register/react',
  () => ({
    useRegisterSW: () => {
      const [needRefresh, setNeedRefresh] = jest
        .requireActual('react')
        .useState(mockUpdateWaiting);
      return {
        needRefresh: [needRefresh, setNeedRefresh],
        offlineReady: [false, jest.fn()],
        updateServiceWorker: mockUpdateServiceWorker,
      };
    },
  }),
  { virtual: true },
);

beforeEach(() => {
  mockUpdateWaiting = true;
  mockUpdateServiceWorker.mockClear();
});

describe('UpdatePrompt', () => {
  test('shows the update banner and reloads into the new version', () => {
    render(<UpdatePrompt />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'A new version is ready',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(mockUpdateServiceWorker).toHaveBeenCalledWith(true);
  });

  test('empties the status region when dismissed, without reloading', () => {
    render(<UpdatePrompt />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(mockUpdateServiceWorker).not.toHaveBeenCalled();
  });

  test('keeps the status region empty while no update is waiting', () => {
    mockUpdateWaiting = false;

    render(<UpdatePrompt />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
