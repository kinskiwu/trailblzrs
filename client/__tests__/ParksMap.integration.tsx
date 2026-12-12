import { act, render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import GoogleMapsProvider from '../src/components/GoogleMapsProvider';
import { clusterPins } from '../src/lib/clusterPins';
import ParksMap from '../src/components/ParksMap';
import { ApiProvider } from '../src/api/ApiProvider';
import type { Park, ParkAlert, ParkPin } from '../src/types';
import { unusedApis } from './support/unusedApis';

const mockMap = {
  fitBounds: jest.fn(),
  moveCamera: jest.fn(),
  getDiv: () => ({ clientHeight: mockContainerHeight }),
  getZoom: jest.fn(),
  setZoom: jest.fn(),
};
let mockContainerHeight = 800;
let mockMapProps: {
  defaultBounds: { padding: Record<string, number> };
  onCameraChanged: (event: { detail: { zoom: number } }) => void;
};

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    APIProvider: ({ children }: { children: unknown }) =>
      createElement('div', null, children),
    Map: (props: { children: unknown } & typeof mockMapProps) => {
      mockMapProps = props;
      return createElement('div', null, props.children);
    },
    AdvancedMarker: ({
      children,
      title,
      onClick,
    }: {
      children: unknown;
      title?: string;
      onClick?: () => void;
    }) =>
      createElement(
        'div',
        onClick && { role: 'button', 'aria-label': title, onClick },
        children,
      ),
    useMap: () => mockMap,
  };
});

const pin = (
  parkId: string,
  name: string,
  lat = 38.7,
  lon = -109.6,
): ParkPin => ({
  parkId,
  name,
  lat,
  lon,
});

const ARCHES = pin('arches', 'Arches', 38.7, -109.6);
const ACADIA = pin('acadia', 'Acadia', 44.35, -68.2);
const OLYMPIC = pin('olympic', 'Olympic', 48, -123.5);
const ONE_KM_FROM_ARCHES = pin('canyonlands', 'Canyonlands', 38.709, -109.6);

const details: Record<string, Park> = {
  arches: {
    parkId: 'arches',
    name: 'Arches',
    state: 'UT',
    image: 'https://example.test/arches.jpg',
    activities: [],
    historicalRelevance: [],
  },
};

const alert = (id: string): ParkAlert => ({
  id,
  title: `Alert ${id}`,
  description: '',
  category: 'Information',
  url: '',
  lastIndexedDate: '2026-12-01',
});

interface RenderOptions {
  alertsByPark?: Record<string, ParkAlert[]>;
  pins?: ParkPin[];
  selectedIds?: string[];
  hasKey?: boolean;
}

const renderMap = ({
  alertsByPark = {},
  pins = [ARCHES, ACADIA],
  selectedIds = [],
  hasKey = true,
}: RenderOptions = {}) =>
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
            getParksByIds: jest.fn((parkIds: string[]) =>
              Promise.resolve(parkIds.flatMap((id) => details[id] ?? [])),
            ),
            getPins: jest.fn(),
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
          apiKey={hasKey ? 'test-key' : undefined}
          mapId='map-1'
        >
          <ParksMap
            pins={pins}
            selectedIds={selectedIds}
            onToggle={jest.fn()}
          />
        </GoogleMapsProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

const zoomTo = (zoom: number) =>
  act(() => mockMapProps.onCameraChanged({ detail: { zoom } }));

describe('ParksMap fit padding', () => {
  beforeEach(() => {
    mockMap.fitBounds.mockClear();
    mockMap.getZoom.mockReset();
    mockMap.setZoom.mockClear();
    mockContainerHeight = 800;
    window.innerHeight = 800;
  });

  test('the first view is padded too, so no pin sits on the screen edge', () => {
    renderMap();

    expect(mockMapProps.defaultBounds.padding).toEqual({
      top: 160,
      right: 48,
      bottom: 220,
      left: 48,
    });
  });

  test('the first view shrinks the top and bottom padding on a short screen', () => {
    window.innerHeight = 380;

    renderMap();

    const { padding } = mockMapProps.defaultBounds;
    expect(padding.top).toBeCloseTo(96);
    expect(padding.bottom).toBeCloseTo(132);
  });

  test('keeps clear of the search bar and the tray on a tall map', () => {
    renderMap();

    expect(mockMap.fitBounds).toHaveBeenCalledWith(
      { north: 44.35, south: 38.7, east: -68.2, west: -109.6 },
      { top: 160, right: 48, bottom: 220, left: 48 },
    );
  });

  test('shrinks the top and bottom padding to 60% of a short map', () => {
    mockContainerHeight = 380;

    renderMap();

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

    renderMap();

    expect(mockMap.setZoom).toHaveBeenCalledWith(9);
  });

  test('leaves a wide fit alone', () => {
    mockMap.getZoom.mockReturnValue(5);

    renderMap();

    expect(mockMap.setZoom).not.toHaveBeenCalled();
  });
});

describe('ParksMap pins', () => {
  test('draws one marker per pin', () => {
    renderMap({ pins: [ARCHES, ACADIA, OLYMPIC] });

    expect(screen.getByRole('button', { name: 'Arches' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Acadia' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Olympic' })).toBeVisible();
  });

  test('draws no pins and says "Map unavailable" with no browser key', () => {
    renderMap({ hasKey: false });

    expect(screen.getByText('Map unavailable')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Arches' })).toBeNull();
  });

  test('numbers a picked pin in visit order', () => {
    renderMap({ selectedIds: ['acadia', 'arches'] });

    expect(
      screen.getByRole('button', { name: 'Acadia, pick 1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Arches, pick 2' }),
    ).toBeVisible();
  });
});

describe('ParksMap clusters', () => {
  const closePins = [ARCHES, ONE_KM_FROM_ARCHES];

  beforeEach(() => mockMap.moveCamera.mockClear());

  test('two pins 1 km apart show one cluster labelled 2 at zoom 3', () => {
    renderMap({ pins: closePins });

    const cluster = screen.getByRole('button', { name: '2 parks, zoom in' });
    expect(cluster).toHaveTextContent('2');
    expect(screen.queryByRole('button', { name: 'Arches' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Canyonlands' })).toBeNull();
  });

  test('tapping a cluster zooms in until its pins separate', () => {
    renderMap({ pins: closePins });

    fireEvent.click(screen.getByRole('button', { name: '2 parks, zoom in' }));

    const [cluster] = clusterPins(closePins, 3);
    if (cluster.kind !== 'cluster') throw new Error('expected a cluster');
    expect(mockMap.moveCamera).toHaveBeenCalledWith({
      center: { lat: cluster.lat, lng: cluster.lon },
      zoom: cluster.expansionZoom,
    });
    expect(screen.getByRole('button', { name: 'Arches' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Canyonlands' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /zoom in/ })).toBeNull();
  });

  test('separates the pins when the map itself zooms in', () => {
    renderMap({ pins: closePins });

    zoomTo(15);

    expect(screen.getByRole('button', { name: 'Arches' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Canyonlands' })).toBeVisible();
  });

  test('groups them again when the map zooms back out', () => {
    renderMap({ pins: closePins });
    zoomTo(15);

    zoomTo(3);

    expect(
      screen.getByRole('button', { name: '2 parks, zoom in' }),
    ).toBeVisible();
  });

  test('never hides a picked pin inside a cluster', () => {
    renderMap({ pins: closePins, selectedIds: ['arches'] });

    expect(
      screen.getByRole('button', { name: 'Arches, pick 1' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Canyonlands' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /zoom in/ })).toBeNull();
  });
});

describe('ParksMap peek card', () => {
  test('shows the alert count of the opened park', async () => {
    renderMap({ alertsByPark: { arches: [alert('a'), alert('b')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Arches' }));
    expect(await screen.findByText('2 alerts')).toBeVisible();
  });

  test('says "1 alert" for a single alert', async () => {
    renderMap({ alertsByPark: { arches: [alert('a')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Arches' }));
    expect(await screen.findByText('1 alert')).toBeVisible();
  });

  test('shows nothing about alerts when the park has none', async () => {
    renderMap({ alertsByPark: { arches: [alert('a')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Acadia' }));
    await screen.findByRole('region', { name: 'Acadia' });
    expect(screen.queryByText(/alert/)).not.toBeInTheDocument();
  });

  test('fills in the opened park state and photo from its stored details', async () => {
    renderMap();
    fireEvent.click(screen.getByRole('button', { name: 'Arches' }));

    expect(await screen.findByText('UT')).toBeVisible();
    expect(
      screen.getByRole('region', { name: 'Arches' }).querySelector('img'),
    ).toHaveAttribute('src', 'https://example.test/arches.jpg');
  });
});
