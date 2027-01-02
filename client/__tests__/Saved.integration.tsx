import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { ApiProvider } from '../src/api/ApiProvider';
import { TripDraftProvider } from '../src/contexts/TripDraftContext';
import Saved from '../src/pages/Saved';
import type { Park } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

const park = (parkId: string, name: string): Park => ({
  parkId,
  name,
  state: 'UT',
  activities: [],
  topics: [],
});
const ZION = park('zion', 'Zion');
const ARCHES = park('arches', 'Arches');

const LocationProbe = () => (
  <output data-testid='search'>{useLocation().search}</output>
);

const renderSaved = ({
  list = jest.fn().mockResolvedValue(['zion', 'arches']),
  getParksByIds = jest.fn().mockResolvedValue([ZION, ARCHES]),
}: { list?: jest.Mock; getParksByIds?: jest.Mock } = {}) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider
        apis={stubApis({
          favorites: { list },
          parks: { getParksByIds },
        })}
      >
        <TripDraftProvider>
          <MemoryRouter initialEntries={['/saved']}>
            <Saved />
            <LocationProbe />
          </MemoryRouter>
        </TripDraftProvider>
      </ApiProvider>
    </QueryClientProvider>,
  );

describe('Saved page', () => {
  test('lists the favourites by name, each with a heart and an add-to-trip button', async () => {
    renderSaved();

    expect(
      await screen.findByRole('heading', { name: 'Saved' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Zion')).toBeInTheDocument();
    expect(screen.getByText('Arches')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Save Zion', pressed: true }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add Zion to trip' }));

    expect(
      screen.getByRole('button', { name: 'Remove Zion from trip' }),
    ).toBeInTheDocument();
  });

  test('a row opens the park sheet with park=<id>, and Close returns to the list', async () => {
    renderSaved();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Zion details' }),
    );

    const sheet = await screen.findByRole('dialog', { name: 'Zion' });
    expect(screen.getByTestId('search')).toHaveTextContent('?park=zion');

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('search')).toBeEmptyDOMElement();
  });

  test('with no favourites it says so and links to Explore', async () => {
    renderSaved({ list: jest.fn().mockResolvedValue([]) });

    const heading = await screen.findByText('Nothing saved yet.');
    expect(
      heading.parentElement?.querySelector('[data-cat="hug"]'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore parks' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  test('a failed load offers Try again, which loads the list', async () => {
    const list = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(['zion']);
    renderSaved({ list, getParksByIds: jest.fn().mockResolvedValue([ZION]) });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load your saved parks",
    );
    expect(screen.queryByText('Nothing saved yet.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Zion')).toBeInTheDocument();
  });
});
