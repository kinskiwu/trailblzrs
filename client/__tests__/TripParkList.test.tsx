import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import TripParkList from '../src/components/TripParkList';
import type { Park } from '../src/types';
import { dragWithKeyboard, stackRowRects } from './support/reorderParks';
import { newQueryClient, stubApis } from './support/stubApis';

const park = (parkId: string, name: string): Park => ({
  parkId,
  name,
  activities: [],
  topics: [],
});

const renderList = (parkIds: string[]) => {
  const onReorder = jest.fn();
  const onRemove = jest.fn();
  const apis = stubApis({
    parks: {
      getParksByIds: jest
        .fn()
        .mockResolvedValue([
          park('yose', 'Yosemite'),
          park('zion', 'Zion'),
          park('arch', 'Arches'),
        ]),
    },
  });
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={apis}>
        <TripParkList
          parkIds={parkIds}
          onReorder={onReorder}
          onRemove={onRemove}
        />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { onReorder, onRemove };
};

describe('TripParkList', () => {
  beforeEach(() => {
    stackRowRects();
  });
  afterEach(() => jest.restoreAllMocks());

  test('each park has a drag handle, and no number or arrow buttons', async () => {
    renderList(['yose', 'zion']);

    expect(await screen.findByText('Zion')).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Reorder Yosemite' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Reorder Zion' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Move .* (up|down)/ }),
    ).toBeNull();
    expect(screen.queryByText('1')).toBeNull();
  });

  describe('the photo beside the handle', () => {
    const renderRow = async (image?: string) => {
      const parks = [{ ...park('zion', 'Zion'), image }];
      render(
        <QueryClientProvider client={newQueryClient()}>
          <ApiProvider
            apis={stubApis({
              parks: { getParksByIds: jest.fn().mockResolvedValue(parks) },
            })}
          >
            <TripParkList
              parkIds={['zion']}
              onReorder={jest.fn()}
              onRemove={jest.fn()}
            />
          </ApiProvider>
        </QueryClientProvider>,
      );
      await screen.findByText('Zion');
      return screen.getByText('Zion').closest('li')!;
    };

    test('shows the resized NPS photo', async () => {
      const row = await renderRow('https://www.nps.gov/z.jpg');

      await waitFor(() =>
        expect(row.querySelector('img')).toHaveAttribute(
          'src',
          'https://www.nps.gov/z.jpg?width=96',
        ),
      );
    });

    test('keeps an empty tile for a park with no photo', async () => {
      const row = await renderRow();

      expect(row.querySelector('img')).toBeNull();
      expect(row.querySelector('.photo')).toBeInTheDocument();
    });

    test('falls back to the empty tile when the photo fails to load', async () => {
      const row = await renderRow('https://www.nps.gov/z.jpg');
      const photo = await waitFor(() => {
        const img = row.querySelector('img');
        expect(img).toBeInTheDocument();
        return img!;
      });

      fireEvent.error(photo);

      expect(row.querySelector('img')).toBeNull();
      expect(row.querySelector('.photo')).toBeInTheDocument();
    });
  });

  test('a keyboard drag reports the new order and announces the position', async () => {
    const { onReorder } = renderList(['yose', 'zion', 'arch']);
    await screen.findByText('Zion');

    await dragWithKeyboard('Zion', 'ArrowUp');

    expect(onReorder).toHaveBeenCalledWith(['zion', 'yose', 'arch']);
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        /Zion was moved to position 1 of 3/,
      ),
    );
  });
});
