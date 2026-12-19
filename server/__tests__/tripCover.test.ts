import { findTripPhotos } from '../src/services/tripCover.js';
import { fakeParksService } from './support/stubs.js';

const catalog = (images: Record<string, string | null>) => {
  const parks = fakeParksService();
  parks.getParkImages.mockImplementation(
    async (ids) =>
      ids.map((parkId) => ({ parkId, image: images[parkId] ?? null })) as never,
  );
  return parks;
};

const day = (date: string, ...parkIds: string[]) => ({ date, parkIds });

const trip = (
  days: ReturnType<typeof day>[],
  undatedParkIds: string[] = [],
) => ({
  parkIds: [...days.flatMap((dated) => dated.parkIds), ...undatedParkIds],
  days,
});

describe('findTripPhotos', () => {
  test('lists each trip’s park photos in route order and each day’s first park photo, with one park query', async () => {
    const parks = catalog({ a: 'a.jpg', b: 'b.jpg', c: 'c.jpg' });

    const photos = await findTripPhotos(parks, [
      trip([day('2026-06-01', 'a', 'b'), day('2026-06-02', 'c')]),
      trip([day('2026-07-01', 'b')]),
    ]);

    expect(photos).toEqual([
      {
        parkImages: ['a.jpg', 'b.jpg', 'c.jpg'],
        dayImages: [
          { date: '2026-06-01', image: 'a.jpg' },
          { date: '2026-06-02', image: 'c.jpg' },
        ],
      },
      {
        parkImages: ['b.jpg'],
        dayImages: [{ date: '2026-07-01', image: 'b.jpg' }],
      },
    ]);
    expect(parks.getParkImages).toHaveBeenCalledTimes(1);
  });

  test('an undated trip still gets its park photos, and a partly dated trip gets day photos for the dated days only', async () => {
    const parks = catalog({ a: 'a.jpg', b: 'b.jpg', c: 'c.jpg' });

    const photos = await findTripPhotos(parks, [
      trip([], ['a', 'b']),
      trip([day('2026-06-01', 'a')], ['b', 'c']),
    ]);

    expect(photos).toEqual([
      { parkImages: ['a.jpg', 'b.jpg'] },
      {
        parkImages: ['a.jpg', 'b.jpg', 'c.jpg'],
        dayImages: [{ date: '2026-06-01', image: 'a.jpg' }],
      },
    ]);
  });

  test('skips repeated parks and parks without an image, and caps the list at five', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const parks = catalog({
      ...Object.fromEntries(ids.map((id) => [id, `${id}.jpg`])),
      a: null,
    });

    const [photos] = await findTripPhotos(parks, [
      trip([
        day('2026-06-01', 'a', 'b', 'b'),
        day('2026-06-02', ...ids.slice(2)),
      ]),
    ]);

    expect(photos?.parkImages).toEqual([
      'b.jpg',
      'c.jpg',
      'd.jpg',
      'e.jpg',
      'f.jpg',
    ]);
    expect(photos?.dayImages).toEqual([
      { date: '2026-06-01', image: 'b.jpg' },
      { date: '2026-06-02', image: 'c.jpg' },
    ]);
  });

  test('asks the catalog nothing for trips without parks', async () => {
    const parks = fakeParksService();

    const photos = await findTripPhotos(parks, [
      trip([]),
      trip([day('2026-06-01')]),
    ]);

    expect(photos).toEqual([{}, {}]);
    expect(parks.getParkImages).not.toHaveBeenCalled();
  });
});
