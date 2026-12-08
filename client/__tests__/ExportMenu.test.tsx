import { act, fireEvent, render, screen, within } from '@testing-library/react';
import ExportMenu from '../src/components/ExportMenu';
import { toGpx, toIcs } from '../src/lib/exportTrip';
import type { TripDay, TripRoute } from '../src/types';

const stops = [{ parkId: 'yose', name: 'Yosemite', lat: 37.86, lon: -119.53 }];

const trip: TripDay[] = [
  {
    date: '2026-12-11',
    parkDetails: [
      {
        parkId: 'yose',
        parkName: 'Yosemite',
        state: 'CA',
        npsLink: '',
        directions: '',
      },
    ],
    forecastDetails: [],
  },
  { date: '2026-12-10', parkDetails: [], forecastDetails: [] },
];

const place = { placeId: 'home', label: 'Home', lat: 37.77, lon: -122.42 };
const route: TripRoute = {
  start: place,
  end: place,
  roundTrip: true,
  maxDriveHours: 6,
  days: [
    {
      date: '2026-12-11',
      parkIds: ['yose'],
      driveMinutes: 120,
      distanceMiles: 100,
      longDrive: false,
    },
  ],
  geometry: [[-119.53, 37.86]],
};

const TRIP_LINK = `${window.location.origin}/trips/trip-1`;

const setup = (
  props: Partial<React.ComponentProps<typeof ExportMenu>> = {},
) => {
  const download = jest.fn();
  const clipboard = { writeText: jest.fn().mockResolvedValue(undefined) };
  const share = jest.fn().mockResolvedValue(undefined);
  render(
    <ExportMenu
      tripId='trip-1'
      trip={trip}
      route={route}
      stops={stops}
      target={{ share, clipboard }}
      download={download}
      {...props}
    />,
  );
  return { share, clipboard, download };
};

const openShareSheet = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Share trip' }));
  return within(screen.getByRole('dialog', { name: 'Share trip' }));
};

describe('ExportMenu', () => {
  test('Share uses navigator.share with the trip link', async () => {
    const { share, clipboard } = setup();

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );

    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: TRIP_LINK }),
    );
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  test('Share without navigator.share copies the link and shows "Link copied"', async () => {
    const clipboard = { writeText: jest.fn().mockResolvedValue(undefined) };
    setup({ target: { clipboard } });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );

    expect(clipboard.writeText).toHaveBeenCalledWith(TRIP_LINK);
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
  });

  test('cancelling the share sheet (AbortError) shows no error', async () => {
    const share = jest
      .fn()
      .mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    setup({ target: { share, clipboard: { writeText: jest.fn() } } });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );
    await act(async () => {});

    expect(share).toHaveBeenCalled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('a share failure other than cancelling shows an error', async () => {
    const share = jest.fn().mockRejectedValue(new Error('boom'));
    setup({ target: { share, clipboard: { writeText: jest.fn() } } });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't share the trip link",
    );
  });

  test('Download GPX shows for a trip with stops and no route', () => {
    setup({ route: undefined });

    expect(
      openShareSheet().getByRole('button', { name: 'Download GPX' }),
    ).toBeInTheDocument();
  });

  test('Download GPX is hidden while the trip has no stops', () => {
    setup({ stops: [] });

    expect(
      openShareSheet().queryByRole('button', { name: 'Download GPX' }),
    ).not.toBeInTheDocument();
    expect(
      openShareSheet().getByRole('button', { name: 'Add to calendar' }),
    ).toBeInTheDocument();
  });

  test('Download GPX saves trailblzrs-<startDate>.gpx with the GPX document', async () => {
    const { download } = setup({ route: undefined });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Download GPX' }),
    );

    expect(download).toHaveBeenCalledWith({
      name: 'trailblzrs-2026-12-10.gpx',
      type: 'application/gpx+xml',
      content: toGpx(stops),
    });
  });

  test('Add to calendar saves trailblzrs-<startDate>.ics with the calendar', async () => {
    const { download } = setup();

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Add to calendar' }),
    );

    expect(download).toHaveBeenCalledWith({
      name: 'trailblzrs-2026-12-10.ics',
      type: 'text/calendar',
      content: toIcs(trip, 'trip-1'),
    });
  });

  test('Open in Google Maps links to the route and opens in a new tab', () => {
    setup();

    const link = openShareSheet().getByRole('link', {
      name: 'Open in Google Maps',
    });

    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&origin=37.77,-122.42&destination=37.77,-122.42&waypoints=37.86,-119.53&travelmode=driving',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  test('Open in Google Maps is hidden without a route, offline or while the route loads', () => {
    setup({ route: undefined });

    expect(
      openShareSheet().queryByRole('link', { name: /Google Maps/ }),
    ).not.toBeInTheDocument();
    expect(
      openShareSheet().getByRole('button', { name: 'Download GPX' }),
    ).toBeInTheDocument();
  });

  test('Open in Google Maps is hidden while the stops are still loading', () => {
    setup({ stops: [] });

    expect(
      openShareSheet().queryByRole('link', { name: /Google Maps/ }),
    ).not.toBeInTheDocument();
  });

  test('a trip that needs several links shows one numbered "Open in Google Maps, part n of m" link per part', () => {
    const parkIds = ['a', 'b', 'c', 'd'];
    const manyStops = parkIds.map((id, i) => ({
      parkId: id,
      name: id,
      lat: 30 + i,
      lon: -100 - i,
    }));
    setup({
      stops: manyStops,
      route: {
        ...route,
        days: [{ ...route.days[0], parkIds }],
      },
    });

    const sheet = openShareSheet();
    expect(
      sheet.getByRole('link', { name: 'Open in Google Maps, part 1 of 2' }),
    ).toBeInTheDocument();
    expect(
      sheet.getByRole('link', { name: 'Open in Google Maps, part 2 of 2' }),
    ).toBeInTheDocument();
  });

  test('the dock holds only the leading action and Share trip until the sheet opens', () => {
    setup({ leading: <button type='button'>Edit</button> });

    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Edit', 'Share trip']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
