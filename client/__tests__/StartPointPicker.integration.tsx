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

interface SetupOptions {
  geolocation?: Pick<Geolocation, 'getCurrentPosition'>;
  reversePlace?: jest.Mock;
  recentStarts?: jest.Mock;
}

const failWith = (code: number) => ({
  getCurrentPosition: jest.fn((_ok, fail) => fail({ code })),
});

const setup = (
  searchResult = [{ placeId: 'p1', label: zion.label }],
  { geolocation, reversePlace, recentStarts }: SetupOptions = {},
) => {
  (newSessionToken as jest.Mock).mockReset();
  (newSessionToken as jest.Mock)
    .mockReturnValueOnce('t1')
    .mockReturnValueOnce('t2')
    .mockReturnValue('later');
  const searchPlaces = jest.fn().mockResolvedValue(searchResult);
  const resolvePlace = jest.fn().mockResolvedValue(zion);
  const apis = stubApis({
    plan: {
      searchPlaces,
      resolvePlace,
      ...(reversePlace && { reversePlace }),
      ...(recentStarts && { recentStarts }),
    },
  });
  const onChange = jest.fn();
  const Harness = () => {
    const [value, setValue] = useState<Place | null>(null);
    return (
      <StartPointPicker
        label='Start'
        allowLocation={geolocation !== undefined || recentStarts !== undefined}
        geolocation={geolocation}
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

  test('uses the current location and reverse-looks it up under a 10 second timeout', async () => {
    const here = { ...zion, label: 'Springdale, UT' };
    const getCurrentPosition = jest.fn((ok) =>
      ok({ coords: { latitude: 37.2, longitude: -112.9 } }),
    );
    const reversePlace = jest.fn().mockResolvedValue(here);
    const { onChange } = setup(undefined, {
      geolocation: { getCurrentPosition },
      reversePlace,
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(here));
    expect(reversePlace).toHaveBeenCalledWith(37.2, -112.9);
    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { timeout: 10_000 },
    );
  });

  test.each([
    [2, /couldn.t find where you are/i],
    [3, /took too long/i],
  ])(
    'a location failure with code %i gets its own message',
    (code, message) => {
      setup(undefined, { geolocation: failWith(code) });

      fireEvent.click(
        screen.getByRole('button', { name: 'Use my current location' }),
      );

      expect(screen.getByRole('status')).toHaveTextContent(message);
      expect(screen.getByRole('status')).toHaveTextContent(/type an address/i);
      expect(screen.queryByText(/Safari/)).not.toBeInTheDocument();
    },
  );

  test('a failed address lookup says so instead of blaming location settings', async () => {
    const reversePlace = jest.fn().mockRejectedValue(new Error('down'));
    const granted = {
      getCurrentPosition: jest.fn((ok) =>
        ok({ coords: { latitude: 1, longitude: 2 } }),
      ),
    };
    setup(undefined, { geolocation: granted, reversePlace });
    fireEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      /couldn.t find an address/i,
    );
  });

  test('a denied permission names where to allow location in Chrome, Safari and iPhone', () => {
    setup(undefined, { geolocation: failWith(1) });

    fireEvent.click(
      screen.getByRole('button', { name: 'Use my current location' }),
    );

    const help = screen.getByRole('status');
    expect(help).toHaveTextContent(/blocked for this site/i);
    expect(help).toHaveTextContent(/Chrome/);
    expect(help).toHaveTextContent(/Safari/);
    expect(help).toHaveTextContent(/iPhone/);
  });

  test('focusing the empty start field lists recent starts, and picking one sets it', async () => {
    const denver = { placeId: 'p2', label: 'Denver, CO', lat: 39.7, lon: -105 };
    const recentStarts = jest.fn().mockResolvedValue([denver]);
    const { onChange } = setup(undefined, { recentStarts });
    expect(recentStarts).not.toHaveBeenCalled();

    fireEvent.focus(screen.getByLabelText('Start'));
    fireEvent.click(await screen.findByRole('button', { name: denver.label }));

    expect(onChange).toHaveBeenCalledWith(denver);
    expect(
      screen.queryByRole('button', { name: denver.label }),
    ).not.toBeInTheDocument();
  });

  test('recent starts give way to typing and to a tap outside', async () => {
    const denver = { placeId: 'p2', label: 'Denver, CO', lat: 39.7, lon: -105 };
    setup(undefined, { recentStarts: jest.fn().mockResolvedValue([denver]) });
    fireEvent.focus(screen.getByLabelText('Start'));
    await screen.findByRole('button', { name: denver.label });

    fireEvent.pointerDown(document.body);
    expect(
      screen.queryByRole('button', { name: denver.label }),
    ).not.toBeInTheDocument();

    fireEvent.focus(screen.getByLabelText('Start'));
    await screen.findByRole('button', { name: denver.label });
    type('zi');
    expect(
      screen.queryByRole('button', { name: denver.label }),
    ).not.toBeInTheDocument();
  });
});
