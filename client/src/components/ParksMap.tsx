import { useEffect, useState } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import { clusterPins, type MapItem } from '../lib/clusterPins';
import { useExploreView } from '../hooks/useExploreView';
import { fitPaddingFor } from '../lib/fitPadding';
import {
  FACE_IMAGE_WIDTH,
  PEEK_IMAGE_WIDTH,
  npsImageUrl,
} from '../lib/npsImage';
import { extentOf } from '../lib/routeOutline';
import { statesOf } from '../lib/statesOf';
import { useParkAlerts, useParksByIds } from '../queries/parks';
import type { ParkPin } from '../types';
import AddButton from './AddButton';
import HeartButton from './HeartButton';
import MapCanvas from './MapCanvas';
import MapMarker from './MapMarker';
import ParkDetail from './ParkDetail';
import styles from './ParksMap.module.css';

const FIT_PADDING = { top: 160, right: 48, bottom: 220, left: 48 };
const MAX_VERTICAL_PADDING_SHARE = 0.6;

const MAX_FIT_ZOOM = 9;
const UNITED_STATES_VIEW = { center: { lat: 39.8, lng: -98.5 }, zoom: 3 };
const LOWER_48 = { north: 50, south: 24, east: -66, west: -125 };

const isInLower48 = ({ lat, lon }: ParkPin) =>
  lat >= LOWER_48.south &&
  lat <= LOWER_48.north &&
  lon >= LOWER_48.west &&
  lon <= LOWER_48.east;

// Alaska and Hawaii would widen the fit to ~100° of longitude and shrink the lower 48
const pinsToFit = (pins: ParkPin[]) => {
  const lower48Pins = pins.filter(isInLower48);
  return lower48Pins.length ? lower48Pins : pins;
};

interface ParksMapProps {
  pins: ParkPin[];
  selectedIds: string[];
  onToggle: (parkId: string) => void;
}

interface FitToBoundsProps {
  bounds: google.maps.LatLngBoundsLiteral;
  boundsKey: string;
}

const FitToBounds = ({ bounds, boundsKey }: FitToBoundsProps) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !boundsKey) return;
    map.fitBounds(
      bounds,
      fitPaddingFor(
        FIT_PADDING,
        MAX_VERTICAL_PADDING_SHARE,
        map.getDiv().clientHeight,
      ),
    );
    if ((map.getZoom() ?? 0) > MAX_FIT_ZOOM) map.setZoom(MAX_FIT_ZOOM);
    // bounds is rebuilt every render; boundsKey is its value
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [map, boundsKey]);

  return null;
};

interface ClusterMarkerProps {
  lat: number;
  lon: number;
  count: number;
  expansionZoom: number;
  onZoomIn: (zoom: number) => void;
}

const ClusterMarker = ({
  lat,
  lon,
  count,
  expansionZoom,
  onZoomIn,
}: ClusterMarkerProps) => {
  const map = useMap();

  return (
    <MapMarker
      lat={lat}
      lon={lon}
      title={`${count} parks, zoom in`}
      onClick={() => {
        map?.moveCamera({ center: { lat, lng: lon }, zoom: expansionZoom });
        onZoomIn(expansionZoom);
      }}
    >
      <span className={styles.cluster}>{count}</span>
    </MapMarker>
  );
};

const ParksMap = ({ pins, selectedIds, onToggle }: ParksMapProps) => {
  const {
    parkId: openParkId,
    openPark: openCard,
    closePark,
  } = useExploreView();
  const [detailsParkId, setDetailsParkId] = useState<string>();
  const [zoom, setZoom] = useState(UNITED_STATES_VIEW.zoom);

  const openPin = pins.find(({ parkId }) => parkId === openParkId);
  const isOpenParkSelected = openPin
    ? selectedIds.includes(openPin.parkId)
    : false;
  const storedParkIds = [
    ...new Set([...selectedIds, ...(openPin ? [openPin.parkId] : [])]),
  ];
  const storedParksQuery = useParksByIds(storedParkIds);
  const storedParks = new Map(
    (storedParksQuery.data ?? []).map((park) => [park.parkId, park]),
  );
  const openPark = openPin && storedParks.get(openPin.parkId);
  const openParkStates = openPark && statesOf(openPark);

  const alertCount =
    useParkAlerts(openPin ? [openPin.parkId] : []).get(openPin?.parkId ?? '')
      ?.length ?? 0;
  const { minLon, maxLon, minLat, maxLat } = extentOf(
    pinsToFit(pins).map(({ lon, lat }): [number, number] => [lon, lat]),
  );
  const bounds = { north: maxLat, south: minLat, east: maxLon, west: minLon };
  const boundsKey = pins.length ? Object.values(bounds).join(',') : '';

  const items: MapItem[] = [
    ...pins
      .filter(({ parkId }) => selectedIds.includes(parkId))
      .map((pin): MapItem => ({ kind: 'pin', pin })),
    ...clusterPins(
      pins.filter(({ parkId }) => !selectedIds.includes(parkId)),
      zoom,
    ),
  ];

  return (
    <div className={styles.map}>
      <MapCanvas
        // Rounding up would cluster for a closer zoom than drawn, so near pins could overlap.
        onCameraChanged={({ detail }) => setZoom(Math.floor(detail.zoom))}
        // Raster maps default to whole zoom levels, which leaves a phone's lower 48 at 40% of the width.
        isFractionalZoomEnabled
        {...(pins.length
          ? {
              defaultBounds: {
                ...bounds,
                padding: fitPaddingFor(
                  FIT_PADDING,
                  MAX_VERTICAL_PADDING_SHARE,
                  window.innerHeight,
                ),
              },
            }
          : {
              defaultCenter: UNITED_STATES_VIEW.center,
              defaultZoom: UNITED_STATES_VIEW.zoom,
            })}
      >
        <FitToBounds
          bounds={bounds}
          boundsKey={boundsKey}
        />
        {items.map((item) => {
          if (item.kind === 'cluster')
            return (
              <ClusterMarker
                key={`cluster-${item.id}`}
                lat={item.lat}
                lon={item.lon}
                count={item.count}
                expansionZoom={item.expansionZoom}
                onZoomIn={setZoom}
              />
            );
          const { parkId, name, lat, lon } = item.pin;
          const image = storedParks.get(parkId)?.image;
          const pickOrder = selectedIds.indexOf(parkId) + 1;
          const isOpen = parkId === openParkId;
          const showsPhoto = Boolean(image) && (pickOrder > 0 || isOpen);
          return (
            <MapMarker
              key={parkId}
              lat={lat}
              lon={lon}
              anchor={showsPhoto ? 'bottom' : 'center'}
              title={pickOrder ? `${name}, pick ${pickOrder}` : name}
              onClick={() => {
                openCard(parkId);
                setDetailsParkId(undefined);
              }}
            >
              <span className={styles.pin}>
                {image && showsPhoto ? (
                  <span
                    className={[styles.bubble, pickOrder && styles.picked]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <img
                      src={npsImageUrl(image, FACE_IMAGE_WIDTH)}
                      alt=''
                      className={styles.bubbleImage}
                    />
                    {pickOrder > 0 && (
                      <span className={styles.order}>{pickOrder}</span>
                    )}
                  </span>
                ) : (
                  <span
                    className={[styles.dot, pickOrder && styles.pickedDot]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {pickOrder || ''}
                  </span>
                )}
              </span>
            </MapMarker>
          );
        })}
      </MapCanvas>
      {openPin && (
        <section
          className={styles.peek}
          aria-label={openPin.name}
        >
          {openPark?.image && (
            <img
              src={npsImageUrl(openPark.image, PEEK_IMAGE_WIDTH)}
              alt=''
              className={styles.photo}
            />
          )}
          <div className={styles.peekBody}>
            <h2 className={styles.peekTitle}>{openPin.name}</h2>
            {openParkStates && (
              <p className={styles.peekState}>{openParkStates}</p>
            )}
            {alertCount > 0 && (
              <p className={styles.peekAlerts}>
                {alertCount} {alertCount === 1 ? 'alert' : 'alerts'}
              </p>
            )}
            <div className={styles.peekActions}>
              <button
                type='button'
                className={styles.details}
                disabled={!openPark && !storedParksQuery.isError}
                onClick={() =>
                  openPark
                    ? setDetailsParkId(openPark.parkId)
                    : void storedParksQuery.refetch()
                }
              >
                {openPark || !storedParksQuery.isError
                  ? 'Details'
                  : 'Try again'}
              </button>
              <HeartButton
                parkId={openPin.parkId}
                parkName={openPin.name}
              />
            </div>
          </div>
          <AddButton
            name={openPin.name}
            selected={isOpenParkSelected}
            tone='solid'
            onClick={() => onToggle(openPin.parkId)}
          />
          <button
            type='button'
            className={styles.close}
            aria-label='Close'
            onClick={closePark}
          >
            ×
          </button>
        </section>
      )}
      {openPark && detailsParkId === openPark.parkId && (
        <ParkDetail
          park={openPark}
          selected={isOpenParkSelected}
          onToggle={() => {
            onToggle(openPark.parkId);
            setDetailsParkId(undefined);
          }}
          onClose={() => setDetailsParkId(undefined)}
        />
      )}
    </div>
  );
};

export default ParksMap;
