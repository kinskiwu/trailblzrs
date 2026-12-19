import { render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import ItineraryTimeline from '../src/components/ItineraryTimeline';
import type { Forecast, Park, DatedTripDay, TripRoute } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const parkAt = (
  parkId: string,
  latitude?: number,
  longitude?: number,
): Park => ({
  parkId,
  name: `Park ${parkId}`,
  activities: [],
  topics: [],
  geolocation: latitude === undefined ? undefined : { latitude, longitude },
});

const PARKS = new Map(
  [
    parkAt('a', 36.1, -112.1),
    parkAt('b', 37.3, -113),
    parkAt('c', 38.6, -109.6),
    parkAt('no-coordinates'),
  ].map((park) => [park.parkId, park]),
);

const day = (date: string, ...parkIds: string[]): DatedTripDay => ({
  date,
  parkDetails: parkIds.map((parkId) => ({
    parkId,
    parkName: `Park ${parkId}`,
    state: 'UT',
    npsLink: '',
    directions: '',
  })),
  forecastDetails: [],
});

const routeDay = (
  date: string,
  parkIds: string[],
  longDrive = false,
): TripRoute['days'][number] => ({
  date,
  parkIds,
  driveMinutes: 120,
  distanceMiles: 100,
  longDrive,
});

const ROUTE: TripRoute = {
  start: { placeId: 's', label: 'Home', lat: 40.7, lon: -74 },
  end: { placeId: 'e', label: 'Las Vegas', lat: 36.17, lon: -115.14 },
  roundTrip: false,
  maxDriveHours: 8,
  days: [
    routeDay('2026-06-01', ['a', 'no-coordinates', 'b']),
    routeDay('2026-06-02', ['c'], true),
  ],
  geometry: [],
};

const NO_FORECAST: Forecast = {
  high: null,
  low: null,
  weather: null,
  windSpeed: null,
  humidity: null,
  precipitationChance: null,
  icon: null,
};
const getForecast = jest.fn().mockResolvedValue(NO_FORECAST);

const renderTimeline = (finalLegMinutes: number, dayIndex: number) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={stubApis({ forecast: { getForecast } })}>
        <ItineraryTimeline
          tripDetails={[
            day('2026-06-01', 'a', 'no-coordinates', 'b'),
            day('2026-06-02', 'c'),
          ]}
          route={{
            ...ROUTE,
            finalLeg: { driveMinutes: finalLegMinutes, distanceMiles: 480 },
          }}
          parks={PARKS}
          today='2026-06-01'
          dayIndex={dayIndex}
          onOpenPark={jest.fn()}
        />
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('ItineraryTimeline drive links', () => {
  test.each([
    { finalLegMinutes: 60, noteFollowsFinalDrive: false },
    { finalLegMinutes: 540, noteFollowsFinalDrive: true },
  ])(
    'links each drive, the final one included, and flags the long drive (final leg $finalLegMinutes min)',
    ({ finalLegMinutes, noteFollowsFinalDrive }) => {
      const dayOne = renderTimeline(finalLegMinutes, 0);
      expect(
        within(screen.getByRole('region', { name: 'Day 1' })).queryByText(
          'Open this drive',
        ),
      ).not.toBeInTheDocument();
      dayOne.unmount();
      renderTimeline(finalLegMinutes, 1);
      const dayTwo = within(screen.getByRole('region', { name: 'Day 2' }));
      expect(dayTwo.getAllByText('Open this drive')).toHaveLength(2);
      expect(
        dayTwo.getByRole('link', { name: 'Apple Maps: drive to Park c' }),
      ).toHaveAttribute(
        'href',
        'https://maps.apple.com/directions?source=37.3,-113&destination=38.6,-109.6&mode=driving',
      );
      expect(
        dayTwo.getByRole('link', { name: 'Google Maps: drive to Park c' }),
      ).toBeInTheDocument();
      const finalLink = dayTwo.getByRole('link', {
        name: 'Open in Google Maps: drive to Las Vegas',
      });
      expect(finalLink).toHaveAttribute(
        'href',
        expect.stringContaining('origin=38.6,-109.6&destination=36.17,-115.14'),
      );
      expect(finalLink).toHaveAttribute('target', '_blank');
      expect(finalLink).toHaveAttribute('rel', 'noopener noreferrer');
      const note = screen.getByText('Long drive: plan a fuel and food stop');
      const finalDrive = dayTwo.getByText(/Drive to Las Vegas/);
      expect(
        Boolean(
          finalDrive.compareDocumentPosition(note) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(noteFollowsFinalDrive);
    },
  );
});

describe('ItineraryTimeline drive per park', () => {
  const legs = [
    { driveMinutes: 10, distanceMiles: 5 },
    { driveMinutes: 20, distanceMiles: 10 },
    { driveMinutes: 30, distanceMiles: 15 },
    { driveMinutes: 40, distanceMiles: 20 },
    { driveMinutes: 50, distanceMiles: 25 },
  ];
  const renderLegs = (dayIndex: number) =>
    render(
      <QueryClientProvider client={newQueryClient()}>
        <ApiProvider apis={stubApis({ forecast: { getForecast } })}>
          <ItineraryTimeline
            tripDetails={[
              day('2026-06-01', 'a', 'no-coordinates', 'b'),
              day('2026-06-02', 'c'),
            ]}
            route={{
              ...ROUTE,
              legs,
              finalLeg: legs[4],
            }}
            parks={PARKS}
            today='2026-06-01'
            dayIndex={dayIndex}
            onOpenPark={jest.fn()}
          />
        </ApiProvider>
      </QueryClientProvider>,
    );

  test('a day shows the leg into each park, from the stop before it, each with its own map links', () => {
    renderLegs(0);

    const drive = (from: string) =>
      screen.getByRole('group', { name: `Drive from ${from}` });
    expect(
      within(drive('Home'))
        .getByText(/^From Home/)
        .textContent?.replace(/\s/g, ' '),
    ).toBe('From Home · 10 min · 5 mi');
    expect(
      within(drive('Park a'))
        .getByText(/^From Park a/)
        .textContent?.replace(/\s/g, ' '),
    ).toBe('From Park a · 20 min · 10 mi');
    expect(
      within(drive('Park no-coordinates'))
        .getByText(/^From Park no-coordinates/)
        .textContent?.replace(/\s/g, ' '),
    ).toBe('From Park no-coordinates · 30 min · 15 mi');
    expect(within(drive('Park a')).queryByRole('link')).not.toBeInTheDocument();
  });

  test('the next day starts from the last park of the day before, and a day ends with the drive home', () => {
    renderLegs(1);

    const drive = within(
      screen.getByRole('group', { name: 'Drive from Park b' }),
    );
    expect(
      drive.getByText(/^From Park b/).textContent?.replace(/\s/g, ' '),
    ).toBe('From Park b · 40 min · 20 mi');
    expect(
      drive.getByRole('link', { name: 'Apple Maps: drive to Park c' }),
    ).toHaveAttribute(
      'href',
      'https://maps.apple.com/directions?source=37.3,-113&destination=38.6,-109.6&mode=driving',
    );
    expect(
      screen.getByText(/Drive to Las Vegas · 50 min · 25 mi/),
    ).toBeVisible();
    expect(
      within(
        screen.getByRole('group', { name: 'Drive from Park c' }),
      ).getByText(/Drive to Las Vegas/),
    ).toBeVisible();
  });
});
