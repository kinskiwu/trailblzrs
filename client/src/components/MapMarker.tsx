import { Marker } from 'react-map-gl/maplibre';
import type { ComponentProps } from 'react';

type MapMarkerProps = Omit<ComponentProps<typeof Marker>, 'ref'>;

// MapLibre labels every marker wrapper "Map marker" with role button, which hides its own content.
const withoutWrapperSemantics: ComponentProps<typeof Marker>['ref'] = (
  marker,
) => marker?.getElement().setAttribute('role', 'presentation');

const MapMarker = (props: MapMarkerProps) => (
  <Marker
    ref={withoutWrapperSemantics}
    {...props}
  />
);

export default MapMarker;
