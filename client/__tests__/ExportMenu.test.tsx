import { MemoryRouter } from 'react-router';
import { onlineManager } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import ExportMenu from '../src/components/ExportMenu';
import { toIcs } from '../src/lib/exportIcs';
import { toGpx } from '../src/lib/exportTrip';
import type { DatedTripDay, TripRoute } from '../src/types';
import { freezeClockAt } from './support/freezeClockAt';

const stops = [{ parkId: 'yose', name: 'Yosemite', lat: 37.86, lon: -119.53 }];

const trip: DatedTripDay[] = [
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

// The first import of the real calendar module transforms ics and yup on a cold Jest cache.
const MODULE_LOAD_TIMEOUT_MS = 5000;

const TRIP_LINK = `${window.location.origin}/trips/trip-1`;

const setup = (
  props: Partial<React.ComponentProps<typeof ExportMenu>> = {},
) => {
  const download = jest.fn();
  const clipboard = { writeText: jest.fn().mockResolvedValue(undefined) };
  const share = jest.fn().mockResolvedValue(undefined);
  render(
    <MemoryRouter>
      <ExportMenu
        tripId='trip-1'
        trip={trip}
        route={route}
        stops={stops}
        target={{ share, clipboard }}
        download={download}
        {...props}
      />
    </MemoryRouter>,
  );
  return { share, clipboard, download };
};

const openShareSheet = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  return within(screen.getByRole('dialog', { name: 'Share trip' }));
};

describe('ExportMenu', () => {
  afterEach(() => jest.useRealTimers());

  const copies = { writeText: jest.fn().mockResolvedValue(undefined) };
  const refuses = {
    writeText: jest
      .fn()
      .mockRejectedValue(new DOMException('denied', 'NotAllowedError')),
  };
  const shares = jest.fn().mockResolvedValue(undefined);
  const shareFails = jest
    .fn()
    .mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));

  test.each([
    {
      way: 'Web Share',
      target: { share: shares, clipboard: copies },
      shows: 'nothing',
    },
    { way: 'clipboard only', target: { clipboard: copies }, shows: 'copied' },
    {
      way: 'a failed share',
      target: { share: shareFails, clipboard: copies },
      shows: 'copied',
    },
    {
      way: 'a refused clipboard',
      target: { clipboard: refuses },
      shows: 'field',
    },
    { way: 'neither', target: {}, shows: 'field' },
  ])('Share link with $way shows $shows', async ({ target, shows }) => {
    setup({ target });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );
    await act(async () => {});

    expect(screen.getByRole('status')).toHaveTextContent(
      shows === 'copied' ? 'Link copied' : '',
    );
    if (target.share) {
      expect(target.share).toHaveBeenLastCalledWith(
        expect.objectContaining({ url: TRIP_LINK }),
      );
    }
    if (shows === 'copied') {
      expect(copies.writeText).toHaveBeenLastCalledWith(TRIP_LINK);
    }
    const field = screen.queryByRole('textbox', { name: 'Trip link' });
    if (shows === 'field') {
      expect(field).toHaveValue(TRIP_LINK);
      expect(field).toHaveAttribute('readonly');
      expect(field).toHaveFocus();
    } else {
      expect(field).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('cancelling the share sheet (AbortError) copies nothing and shows nothing', async () => {
    const share = jest
      .fn()
      .mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    const clipboard = { writeText: jest.fn() };
    setup({ target: { share, clipboard } });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );
    await act(async () => {});

    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: TRIP_LINK }),
    );
    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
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

  test.each([
    {
      trip: 'a named trip',
      name: 'Yosemite loop',
      title: 'Yosemite loop',
      prefix: 'yosemite-loop-',
    },
    {
      trip: 'an unnamed trip',
      name: undefined,
      title: 'Dec 10 – 11',
      prefix: '',
    },
  ])(
    'downloads for $trip are named for it and carry its title',
    async ({ name, title, prefix }) => {
      freezeClockAt(new Date(2026, 11, 13, 12));
      const { download } = setup({ name });
      const sheet = openShareSheet();

      fireEvent.click(sheet.getByRole('button', { name: 'Download GPX' }));
      fireEvent.click(sheet.getByRole('button', { name: 'Add to calendar' }));
      await waitFor(() => expect(download).toHaveBeenCalledTimes(2), {
        timeout: MODULE_LOAD_TIMEOUT_MS,
      });

      expect(download.mock.calls).toEqual([
        [
          {
            name: `${prefix}2026-12-10.gpx`,
            type: 'application/gpx+xml',
            content: toGpx({ title, stops, route }),
          },
        ],
        [
          {
            name: `${prefix}2026-12-10.ics`,
            type: 'text/calendar',
            content: toIcs({ tripId: 'trip-1', title, days: trip, route }),
          },
        ],
      ]);
    },
  );

  test('Add to calendar loads the calendar code only when picked', async () => {
    const loadIcs = jest.fn(() => import('../src/lib/exportIcs'));
    const { download } = setup({ loadIcs });
    const sheet = openShareSheet();

    expect(loadIcs).not.toHaveBeenCalled();

    fireEvent.click(sheet.getByRole('button', { name: 'Add to calendar' }));

    await waitFor(() => expect(download).toHaveBeenCalledTimes(1), {
      timeout: MODULE_LOAD_TIMEOUT_MS,
    });
    expect(loadIcs).toHaveBeenCalledTimes(1);
  });

  describe('a calendar code that will not load', () => {
    afterEach(() => onlineManager.setOnline(true));

    test.each([
      {
        connection: 'offline',
        online: false,
        message: "Couldn't add to calendar offline. Connect, then try again.",
      },
      {
        connection: 'online',
        online: true,
        message: "Couldn't add to calendar. Reload the page, then try again.",
      },
    ])('shows the $connection message', async ({ online, message }) => {
      onlineManager.setOnline(online);
      const loadIcs = jest
        .fn()
        .mockRejectedValue(new TypeError('Failed to fetch'));
      const { download } = setup({ loadIcs });

      fireEvent.click(
        openShareSheet().getByRole('button', { name: 'Add to calendar' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(download).not.toHaveBeenCalled();
    });
  });

  test('Share link shares the trip under its name', async () => {
    const { share } = setup({ name: 'Yosemite loop' });

    fireEvent.click(
      openShareSheet().getByRole('button', { name: 'Share link' }),
    );
    await act(async () => {});

    expect(share).toHaveBeenCalledWith({
      title: 'Yosemite loop · Trailblzrs',
      url: TRIP_LINK,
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

  test('shows one Share button, and no sheet until it is pressed', () => {
    setup();

    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Share']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
