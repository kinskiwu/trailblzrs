import { render } from '@testing-library/react';
import MapMarker from '../src/components/MapMarker';

const mockMarkerElement = document.createElement('div');

jest.mock('react-map-gl/maplibre', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    Marker: ({
      ref,
      children,
    }: {
      ref: (marker: unknown) => void;
      children: unknown;
    }) => {
      ref({ getElement: () => mockMarkerElement });
      return createElement('span', null, children);
    },
  };
});

describe('MapMarker', () => {
  test('strips the wrapper semantics MapLibre adds, so the content keeps its own name', () => {
    render(
      <MapMarker
        longitude={0}
        latitude={0}
      >
        <button>Stop 1</button>
      </MapMarker>,
    );

    expect(mockMarkerElement).toHaveAttribute('role', 'presentation');
  });
});
