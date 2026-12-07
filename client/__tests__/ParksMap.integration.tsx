import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParksMap from '../src/components/ParksMap';
import { ApiProvider } from '../src/api/ApiProvider';
import type { Park, ParkAlert } from '../src/types';
import { unusedApis } from './support/unusedApis';

jest.mock('../src/components/TripMap', () => ({
  __esModule: true,
  MAP_STYLE: 'test-style',
}));

const mockFitBounds = jest.fn();
let mockContainerHeight = 800;
let mockInitialViewState: {
  fitBoundsOptions: { padding: Record<string, number>; maxZoom: number };
};

jest.mock('react-map-gl/maplibre', () => {
  const { createElement, forwardRef, useImperativeHandle } =
    jest.requireActual('react');
  return {
    __esModule: true,
    default: forwardRef(
      (
        {
          children,
          initialViewState,
        }: { children: unknown; initialViewState: typeof mockInitialViewState },
        ref: unknown,
      ) => {
        mockInitialViewState = initialViewState;
        useImperativeHandle(ref as never, () => ({
          fitBounds: mockFitBounds,
          getContainer: () => ({ clientHeight: mockContainerHeight }),
        }));
        return createElement('div', null, children);
      },
    ),
    Marker: ({ children }: { children: unknown }) =>
      createElement('div', null, children),
    AttributionControl: () => null,
  };
});

const park = (parkId: string, name: string): Park => ({
  parkId,
  name,
  state: 'UT',
  activities: [],
  historicalRelevance: [],
  geolocation: { latitude: 38.7, longitude: -109.6 },
});

const alert = (id: string): ParkAlert => ({
  id,
  title: `Alert ${id}`,
  description: '',
  category: 'Information',
  url: '',
  lastIndexedDate: '2026-12-01',
});

const renderMap = (alertsByPark: Record<string, ParkAlert[]>) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ApiProvider
        apis={{
          ...unusedApis,
          parks: {
            getParks: jest.fn(),
            getParksByIds: jest.fn(),
            getAlerts: jest.fn((parkId: string) =>
              Promise.resolve(alertsByPark[parkId] ?? []),
            ),
          },
          trips: {
            getTrip: jest.fn(),
            listTrips: jest.fn(),
            createTrip: jest.fn(),
            updateTrip: jest.fn(),
            getTripRoute: jest.fn(),
          },
        }}
      >
        <ParksMap
          parks={[park('arches', 'Arches'), park('zion', 'Zion')]}
          selectedIds={[]}
          onToggle={jest.fn()}
        />
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('ParksMap fit padding', () => {
  beforeEach(() => {
    mockFitBounds.mockClear();
    mockContainerHeight = 800;
    window.innerHeight = 800;
  });

  test('the first view is padded too, so no pin sits on the screen edge', () => {
    renderMap({});

    expect(mockInitialViewState.fitBoundsOptions.padding).toEqual({
      top: 160,
      right: 48,
      bottom: 220,
      left: 48,
    });
  });

  test('the first view shrinks the top and bottom padding on a short screen', () => {
    window.innerHeight = 380;

    renderMap({});

    const { padding } = mockInitialViewState.fitBoundsOptions;
    expect(padding.top).toBeCloseTo(96);
    expect(padding.bottom).toBeCloseTo(132);
  });

  test('keeps clear of the search bar and the tray on a tall map', () => {
    renderMap({});

    expect(mockFitBounds).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        padding: { top: 160, right: 48, bottom: 220, left: 48 },
      }),
    );
  });

  test('shrinks the top and bottom padding to 60% of a short map', () => {
    mockContainerHeight = 380;

    renderMap({});

    const { padding } = mockFitBounds.mock.calls[0][1];
    expect(padding.top).toBeCloseTo(96);
    expect(padding.bottom).toBeCloseTo(132);
    expect(padding.left).toBe(48);
    expect(padding.right).toBe(48);
  });
});

describe('ParksMap peek card', () => {
  test('shows the alert count of the opened park', async () => {
    renderMap({ arches: [alert('a'), alert('b')] });
    fireEvent.click(screen.getByRole('button', { name: 'Arches' }));
    expect(await screen.findByText('2 alerts')).toBeVisible();
  });

  test('says "1 alert" for a single alert', async () => {
    renderMap({ arches: [alert('a')] });
    fireEvent.click(screen.getByRole('button', { name: 'Arches' }));
    expect(await screen.findByText('1 alert')).toBeVisible();
  });

  test('shows nothing about alerts when the park has none', async () => {
    renderMap({ arches: [alert('a')] });
    fireEvent.click(screen.getByRole('button', { name: 'Zion' }));
    await screen.findByRole('region', { name: 'Zion' });
    expect(screen.queryByText(/alert/)).not.toBeInTheDocument();
  });
});
