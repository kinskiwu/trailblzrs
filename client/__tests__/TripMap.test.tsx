import { render, screen } from '@testing-library/react';
import GoogleMapsProvider from '../src/components/GoogleMapsProvider';
import TripMap from '../src/components/TripMap';
import type { TripRoute } from '../src/types';

const mockMap = {
  fitBounds: jest.fn(),
  getDiv: () => ({ clientHeight: mockContainerHeight }),
};
let mockContainerHeight = 800;
let mockMapProps: { isFractionalZoomEnabled?: boolean };
const mockPolyline = jest.fn();

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    APILoadingStatus: { FAILED: 'FAILED' },
    useApiLoadingStatus: () => 'LOADED',
    APIProvider: ({ children }: { children: unknown }) =>
      createElement('div', null, children),
    Map: (props: { children: unknown } & typeof mockMapProps) => {
      mockMapProps = props;
      return createElement('div', null, props.children);
    },
    AdvancedMarker: ({ children }: { children: unknown }) =>
      createElement('div', { 'data-testid': 'marker' }, children),
    Polyline: (props: unknown) => {
      mockPolyline(props);
      return null;
    },
    useMap: () => mockMap,
  };
});

const route: TripRoute = {
  start: { placeId: 'p1', label: 'Moab', lat: 38.57, lon: -109.55 },
  end: { placeId: 'p1', label: 'Moab', lat: 38.57, lon: -109.55 },
  roundTrip: true,
  maxDriveHours: 6,
  days: [
    {
      date: '2026-12-10',
      parkIds: ['arches', 'zion'],
      driveMinutes: 300,
      distanceMiles: 250,
      longDrive: false,
    },
  ],
  geometry: [
    [-110, 38],
    [-109, 39],
    [-112, 37],
  ],
};

const parks = [
  { parkId: 'arches', name: 'Arches', lat: 38.7, lon: -109.6 },
  { parkId: 'zion', name: 'Zion', lat: 37.3, lon: -113 },
];

const renderTripMap = () =>
  render(
    <GoogleMapsProvider
      apiKey='test-key'
      mapId='map-1'
    >
      <TripMap
        route={route}
        parks={parks}
      />
    </GoogleMapsProvider>,
  );

describe('TripMap', () => {
  beforeEach(() => {
    mockMap.fitBounds.mockClear();
    mockPolyline.mockClear();
    mockContainerHeight = 800;
  });

  test('draws one numbered marker per park and one for the start', () => {
    renderTripMap();

    expect(screen.getByRole('img', { name: 'Stop 1: Arches' })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Stop 2: Zion' })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Start: Moab' })).toBeVisible();
    expect(screen.getAllByTestId('marker')).toHaveLength(3);
  });

  test('draws the route line with the geometry as { lat, lng } points', () => {
    renderTripMap();

    expect(mockPolyline).toHaveBeenCalledWith(
      expect.objectContaining({
        path: [
          { lat: 38, lng: -110 },
          { lat: 39, lng: -109 },
          { lat: 37, lng: -112 },
        ],
      }),
    );
  });

  test('fits the map to the route once, however often it renders', () => {
    const { rerender } = renderTripMap();
    rerender(
      <GoogleMapsProvider
        apiKey='test-key'
        mapId='map-1'
      >
        <TripMap
          route={route}
          parks={parks}
          activeDay='2026-12-10'
        />
      </GoogleMapsProvider>,
    );

    expect(mockMap.fitBounds).toHaveBeenCalledTimes(1);
    expect(mockMap.fitBounds).toHaveBeenCalledWith(
      { north: 39, south: 37, east: -109, west: -112 },
      expect.anything(),
    );
  });

  test.each([
    {
      height: 0,
      padding: { top: 24.75, right: 48, bottom: 41.25, left: 48 },
    },
    {
      height: 220,
      padding: { top: 24.75, right: 48, bottom: 41.25, left: 48 },
    },
    {
      height: 600,
      padding: { top: 48, right: 48, bottom: 80, left: 48 },
    },
  ])('pads the fit to a $height px map', ({ height, padding }) => {
    mockContainerHeight = height;

    renderTripMap();

    expect(mockMap.fitBounds).toHaveBeenCalledWith(expect.anything(), padding);
  });

  test('zooms in fractional steps so the fit fills the map', () => {
    renderTripMap();

    expect(mockMapProps.isFractionalZoomEnabled).toBe(true);
  });

  test('fits the map again when the route changes', () => {
    const { rerender } = renderTripMap();
    rerender(
      <GoogleMapsProvider
        apiKey='test-key'
        mapId='map-1'
      >
        <TripMap
          route={{
            ...route,
            geometry: [
              [-100, 30],
              [-99, 31],
            ],
          }}
          parks={parks}
        />
      </GoogleMapsProvider>,
    );

    expect(mockMap.fitBounds).toHaveBeenCalledTimes(2);
    expect(mockMap.fitBounds).toHaveBeenLastCalledWith(
      { north: 31, south: 30, east: -99, west: -100 },
      expect.anything(),
    );
  });

  test('says the map is unavailable with no browser key', () => {
    render(
      <GoogleMapsProvider>
        <TripMap
          route={route}
          parks={parks}
        />
      </GoogleMapsProvider>,
    );

    expect(
      screen.getByText(
        "The map can't load right now. Your parks and dates still work.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('marker')).not.toBeInTheDocument();
  });
});
