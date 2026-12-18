import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider } from '../src/api/ApiProvider';
import StartPointPicker from '../src/components/StartPointPicker';
import { newSessionToken } from '../src/lib/sessionToken';
import type { Place } from '../src/types';
import { newQueryClient, stubApis } from './support/stubApis';

jest.mock('../src/lib/sessionToken', () => ({ newSessionToken: jest.fn() }));

const zion: Place = {
  placeId: 'p1',
  label: 'Zion National Park, UT',
  lat: 37.2,
  lon: -112.9,
};

const setup = (searchResult = [{ placeId: 'p1', label: zion.label }]) => {
  (newSessionToken as jest.Mock).mockReset();
  (newSessionToken as jest.Mock)
    .mockReturnValueOnce('t1')
    .mockReturnValueOnce('t2')
    .mockReturnValue('later');
  const searchPlaces = jest.fn().mockResolvedValue(searchResult);
  const resolvePlace = jest.fn().mockResolvedValue(zion);
  const apis = stubApis({ plan: { searchPlaces, resolvePlace } });
  const onChange = jest.fn();
  const Harness = () => {
    const [value, setValue] = useState<Place | null>(null);
    return (
      <StartPointPicker
        label='Start'
        value={value}
        onChange={(place) => {
          onChange(place);
          setValue(place);
        }}
      />
    );
  };
  render(
    <QueryClientProvider client={newQueryClient()}>
      <ApiProvider apis={apis}>
        <Harness />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { searchPlaces, resolvePlace, onChange };
};

const type = (text: string) =>
  fireEvent.change(screen.getByLabelText('Start'), { target: { value: text } });

describe('StartPointPicker', () => {
  test('leaves place names as typed, with no browser autofill', () => {
    setup();

    const input = screen.getByLabelText('Start');

    expect(input).toHaveAttribute('autocorrect', 'off');
    expect(input).toHaveAttribute('autocapitalize', 'words');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocomplete', 'off');
  });

  test('searches with the session token and shows Google attribution', async () => {
    const { searchPlaces } = setup();

    type('zion');

    await screen.findByRole('button', { name: zion.label });
    expect(searchPlaces).toHaveBeenCalledWith('zion', 't1');
    expect(screen.getByText(/Google/)).toBeInTheDocument();
  });

  test('choosing a suggestion resolves it under the same token and returns the full place', async () => {
    const { resolvePlace, onChange } = setup();
    type('zion');

    fireEvent.click(await screen.findByRole('button', { name: zion.label }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(zion));
    expect(resolvePlace).toHaveBeenCalledWith('p1', 't1');
  });

  test('the next search after a selection uses a new token', async () => {
    const { searchPlaces, onChange } = setup();
    type('zion');
    fireEvent.click(await screen.findByRole('button', { name: zion.label }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(zion));

    type('zion lodge');

    await waitFor(() =>
      expect(searchPlaces).toHaveBeenCalledWith('zion lodge', 't2'),
    );
  });

  test('a search with no suggestions renders no list', async () => {
    const { searchPlaces } = setup([]);

    type('zion');

    await waitFor(() => expect(searchPlaces).toHaveBeenCalled());
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText(/Google/)).not.toBeInTheDocument();
  });

  test('a tap outside hides the suggestions, and typing brings them back', async () => {
    setup();
    type('zion');
    await screen.findByRole('button', { name: zion.label });

    fireEvent.pointerDown(document.body);

    expect(
      screen.queryByRole('button', { name: zion.label }),
    ).not.toBeInTheDocument();

    type('zion n');

    expect(
      await screen.findByRole('button', { name: zion.label }),
    ).toBeInTheDocument();
  });
});
