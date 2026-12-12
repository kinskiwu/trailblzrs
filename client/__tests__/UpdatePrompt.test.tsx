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

    expect(screen.getByRole('status')).toHaveTextContent('Update available');
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(mockUpdateServiceWorker).toHaveBeenCalledWith(true);
  });

  test('hides the banner when dismissed, without reloading', () => {
    render(<UpdatePrompt />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(mockUpdateServiceWorker).not.toHaveBeenCalled();
  });

  test('shows nothing while no update is waiting', () => {
    mockUpdateWaiting = false;

    render(<UpdatePrompt />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
