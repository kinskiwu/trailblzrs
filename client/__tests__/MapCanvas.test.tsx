import { render, screen } from '@testing-library/react';
import GoogleMapsProvider from '../src/components/GoogleMapsProvider';
import MapCanvas from '../src/components/MapCanvas';

const mockApiProvider = jest.fn();
let mockLoadingStatus = 'LOADED';

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    APIProvider: (props: { children: unknown }) => {
      mockApiProvider(props);
      return createElement('div', null, props.children);
    },
    APILoadingStatus: { FAILED: 'FAILED', AUTH_FAILURE: 'AUTH_FAILURE' },
    useApiLoadingStatus: () => mockLoadingStatus,
    Map: ({ children, mapId }: { children: unknown; mapId?: string }) =>
      createElement(
        'div',
        { 'data-testid': 'map', 'data-map-id': mapId },
        children,
      ),
  };
});

describe('MapCanvas', () => {
  beforeEach(() => {
    mockApiProvider.mockClear();
    mockLoadingStatus = 'LOADED';
  });

  test('says "Map unavailable" and draws no map when there is no browser key', () => {
    render(
      <GoogleMapsProvider mapId='map-1'>
        <MapCanvas>
          <p>child</p>
        </MapCanvas>
      </GoogleMapsProvider>,
    );

    expect(screen.getByText('Map unavailable')).toBeInTheDocument();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
    expect(screen.queryByText('child')).not.toBeInTheDocument();
    expect(mockApiProvider).not.toHaveBeenCalled();
  });

  test('says "Map unavailable" and draws no map when there is a key but no map id', () => {
    render(
      <GoogleMapsProvider apiKey='test-key'>
        <MapCanvas>
          <p>child</p>
        </MapCanvas>
      </GoogleMapsProvider>,
    );

    expect(screen.getByText('Map unavailable')).toBeInTheDocument();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
    expect(screen.queryByText('child')).not.toBeInTheDocument();
    expect(mockApiProvider).not.toHaveBeenCalled();
  });

  test('says "Map unavailable" outside a provider', () => {
    render(<MapCanvas />);

    expect(screen.getByText('Map unavailable')).toBeInTheDocument();
  });

  test('draws the map with the map id and its children when there is a key', () => {
    render(
      <GoogleMapsProvider
        apiKey='test-key'
        mapId='map-1'
      >
        <MapCanvas>
          <p>child</p>
        </MapCanvas>
      </GoogleMapsProvider>,
    );

    expect(screen.getByTestId('map')).toHaveAttribute('data-map-id', 'map-1');
    expect(screen.getByText('child')).toBeInTheDocument();
    expect(screen.queryByText('Map unavailable')).not.toBeInTheDocument();
    expect(mockApiProvider).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'test-key' }),
    );
  });

  test.each(['FAILED', 'AUTH_FAILURE'])(
    'says "Map unavailable" instead of the Google map when the Maps API status is %s',
    (status) => {
      mockLoadingStatus = status;

      render(
        <GoogleMapsProvider
          apiKey='test-key'
          mapId='map-1'
        >
          <MapCanvas>
            <p>child</p>
          </MapCanvas>
        </GoogleMapsProvider>,
      );

      expect(screen.getByText('Map unavailable')).toBeInTheDocument();
      expect(screen.queryByTestId('map')).not.toBeInTheDocument();
      expect(screen.queryByText('child')).not.toBeInTheDocument();
    },
  );
});
