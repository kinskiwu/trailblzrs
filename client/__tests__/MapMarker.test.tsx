import { render, screen } from '@testing-library/react';
import MapMarker from '../src/components/MapMarker';

const mockAdvancedMarker = jest.fn();

jest.mock('@vis.gl/react-google-maps', () => {
  const { createElement } = jest.requireActual('react');
  return {
    __esModule: true,
    AdvancedMarker: (props: { children: unknown }) => {
      mockAdvancedMarker(props);
      return createElement('div', null, props.children);
    },
  };
});

describe('MapMarker', () => {
  beforeEach(() => mockAdvancedMarker.mockClear());

  test('places its content at the point, centred on it', () => {
    render(
      <MapMarker
        lat={38.7}
        lon={-109.6}
      >
        <button>Stop 1</button>
      </MapMarker>,
    );

    expect(screen.getByRole('button', { name: 'Stop 1' })).toBeVisible();
    expect(mockAdvancedMarker).toHaveBeenCalledWith(
      expect.objectContaining({
        position: { lat: 38.7, lng: -109.6 },
        anchorPoint: ['50%', '50%'],
      }),
    );
  });

  test('hands its click handler and name to the map marker', () => {
    const onClick = jest.fn();
    render(
      <MapMarker
        lat={1}
        lon={2}
        title='Zion'
        onClick={onClick}
      >
        <span>Z</span>
      </MapMarker>,
    );

    expect(mockAdvancedMarker).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Zion', onClick }),
    );
  });

  test('anchors the bottom edge of its content to the point on request', () => {
    render(
      <MapMarker
        lat={1}
        lon={2}
        anchor='bottom'
      >
        <button>Zion</button>
      </MapMarker>,
    );

    expect(mockAdvancedMarker).toHaveBeenCalledWith(
      expect.objectContaining({ anchorPoint: ['50%', '100%'] }),
    );
  });
});
