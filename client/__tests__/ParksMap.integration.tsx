import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import GoogleMapsProvider from '../src/components/GoogleMapsProvider';
import ParksMap from '../src/components/ParksMap';
import { ApiProvider } from '../src/api/ApiProvider';
import type { Park, ParkAlert } from '../src/types';
import { unusedApis } from './support/unusedApis';

const mockMap = {
  fitBounds: jest.fn(),
  getDiv: () => ({ clientHeight: mockContainerHeight }),
  getZoom: jest.fn(),
  setZoom: jest.fn(),
};
let mockContainerHeight = 800;
let mockMapProps: {
  defaultBounds: { padding: Record<string, number> };
};

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    APIProvider: ({ children }: { children: unknown }) =>
      createElement('div', null, children),
    Map: (props: { children: unknown; defaultBounds: never }) => {
      mockMapProps = props;
      return createElement('div', null, props.children);
    },
    AdvancedMarker: ({ children }: { children: unknown }) =>
      createElement('div', null, children),
    useMap: () => mockMap,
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

const renderMap = (
  alertsByPark: Record<string, ParkAlert[]>,
  apiKey: string | undefined = 'test-key',
) =>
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
        <GoogleMapsProvider
          apiKey={apiKey}
          mapId='map-1'
        >
          <ParksMap
            parks={[park('arches', 'Arches'), park('zion', 'Zion')]}
            selectedIds={[]}
            onToggle={jest.fn()}
          />
        </GoogleMapsProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('ParksMap fit padding', () => {
  beforeEach(() => {
    mockMap.fitBounds.mockClear();
    mockMap.getZoom.mockReset();
    mockMap.setZoom.mockClear();
    mockContainerHeight = 800;
    window.innerHeight = 800;
  });

  test('the first view is padded too, so no pin sits on the screen edge', () => {
    renderMap({});

    expect(mockMapProps.defaultBounds.padding).toEqual({
      top: 160,
      right: 48,
      bottom: 220,
      left: 48,
    });
  });

  test('the first view shrinks the top and bottom padding on a short screen', () => {
    window.innerHeight = 380;

    renderMap({});

    const { padding } = mockMapProps.defaultBounds;
    expect(padding.top).toBeCloseTo(96);
    expect(padding.bottom).toBeCloseTo(132);
  });

  test('keeps clear of the search bar and the tray on a tall map', () => {
    renderMap({});

    expect(mockMap.fitBounds).toHaveBeenCalledWith(
      { north: 38.7, south: 38.7, east: -109.6, west: -109.6 },
      { top: 160, right: 48, bottom: 220, left: 48 },
    );
  });

  test('shrinks the top and bottom padding to 60% of a short map', () => {
    mockContainerHeight = 380;

    renderMap({});

    const padding = mockMap.fitBounds.mock.calls[0][1];
    expect(padding.top).toBeCloseTo(96);
    expect(padding.bottom).toBeCloseTo(132);
    expect(padding.left).toBe(48);
    expect(padding.right).toBe(48);
  });
});

describe('ParksMap fit zoom', () => {
  beforeEach(() => {
    mockMap.setZoom.mockClear();
    mockMap.getZoom.mockReset();
  });

  test('pulls a tight fit back to zoom 9', () => {
    mockMap.getZoom.mockReturnValue(14);

    renderMap({});

    expect(mockMap.setZoom).toHaveBeenCalledWith(9);
  });

  test('leaves a wide fit alone', () => {
    mockMap.getZoom.mockReturnValue(5);

    renderMap({});

    expect(mockMap.setZoom).not.toHaveBeenCalled();
  });
});

describe('ParksMap pins', () => {
  test('draws one pin per park', () => {
    renderMap({});

    expect(screen.getByRole('button', { name: 'Arches' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Zion' })).toBeVisible();
  });

  test('draws no pins and says "Map unavailable" with no browser key', () => {
    renderMap({}, undefined);

    expect(screen.getByText('Map unavailable')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Arches' })).toBeNull();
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
