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
    APILoadingStatus: { FAILED: 'FAILED' },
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

  test('says the map is unavailable and draws no map when there is no browser key', () => {
    const { container } = render(
      <GoogleMapsProvider mapId='map-1'>
        <MapCanvas>
          <p>child</p>
        </MapCanvas>
      </GoogleMapsProvider>,
    );

    expect(
      screen.getByText(
        "The map can't load right now. Your parks and dates still work.",
      ),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-cat="pin"]')).not.toBeNull();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
    expect(screen.queryByText('child')).not.toBeInTheDocument();
    expect(mockApiProvider).not.toHaveBeenCalled();
  });

  test('says the map is unavailable and draws no map when there is a key but no map id', () => {
    render(
      <GoogleMapsProvider apiKey='test-key'>
        <MapCanvas>
          <p>child</p>
        </MapCanvas>
      </GoogleMapsProvider>,
    );

    expect(
      screen.getByText(
        "The map can't load right now. Your parks and dates still work.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
    expect(screen.queryByText('child')).not.toBeInTheDocument();
    expect(mockApiProvider).not.toHaveBeenCalled();
  });

  test('says the map is unavailable outside a provider', () => {
    render(<MapCanvas />);

    expect(
      screen.getByText(
        "The map can't load right now. Your parks and dates still work.",
      ),
    ).toBeInTheDocument();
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
    expect(
      screen.queryByText(
        "The map can't load right now. Your parks and dates still work.",
      ),
    ).not.toBeInTheDocument();
    expect(mockApiProvider).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'test-key' }),
    );
  });

  test('says the map is unavailable instead of the Google map when the Maps API fails to load', () => {
    mockLoadingStatus = 'FAILED';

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

    expect(
      screen.getByText(
        "The map can't load right now. Your parks and dates still work.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
    expect(screen.queryByText('child')).not.toBeInTheDocument();
  });
});
