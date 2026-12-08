import { clearOfflineCachesQuietly } from '../src/lib/clearOfflineCachesQuietly';

const TIMEOUT_MS = 1000;

afterEach(() => jest.useRealTimers());

describe('clearOfflineCachesQuietly', () => {
  test('runs the clear and resolves when it finishes', async () => {
    const clear = jest.fn().mockResolvedValue(undefined);

    await clearOfflineCachesQuietly(clear, TIMEOUT_MS);

    expect(clear).toHaveBeenCalledTimes(1);
  });

  test('swallows a rejected clear without logging its error', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation();
    const clear = jest.fn().mockRejectedValue(new Error('secret@example.com'));

    await expect(
      clearOfflineCachesQuietly(clear, TIMEOUT_MS),
    ).resolves.toBeUndefined();

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  test('resolves after the timeout when the clear never settles', async () => {
    jest.useFakeTimers();
    const done = jest.fn();
    clearOfflineCachesQuietly(() => new Promise(() => {}), TIMEOUT_MS).then(
      done,
    );

    await jest.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
    expect(done).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  test('leaves no timer running once the clear has finished', async () => {
    jest.useFakeTimers();

    await clearOfflineCachesQuietly(
      jest.fn().mockResolvedValue(undefined),
      TIMEOUT_MS,
    );

    expect(jest.getTimerCount()).toBe(0);
  });
});
