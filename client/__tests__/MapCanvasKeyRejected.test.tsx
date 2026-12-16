import { act, render, screen } from '@testing-library/react';
import GoogleMapsProvider from '../src/components/GoogleMapsProvider';
import MapCanvas from '../src/components/MapCanvas';

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    APIProvider: (props: { children: unknown }) =>
      createElement('div', null, props.children),
    APILoadingStatus: { FAILED: 'FAILED' },
    useApiLoadingStatus: () => 'LOADED',
    Map: ({ children }: { children: unknown }) =>
      createElement('div', { 'data-testid': 'map' }, children),
  };
});

// Its own file: a rejected key stays rejected for the life of the module.
test('says the map is unavailable over the Google map once Google rejects the key', () => {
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

  act(() => window.gm_authFailure?.());

  expect(screen.getByTestId('map')).toContainElement(
    screen.getByText(
      "The map can't load right now. Your parks and dates still work.",
    ),
  );
});
