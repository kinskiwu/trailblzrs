import { act, renderHook } from '@testing-library/react';
import { useDebouncedValue } from '../src/lib/useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('returns the first value at once', () => {
    const { result } = renderHook(() => useDebouncedValue('a', 250));

    expect(result.current).toBe('a');
  });

  test('follows a change only after the delay, restarting on each change', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: 'a' } },
    );

    rerender({ value: 'ab' });
    act(() => jest.advanceTimersByTime(200));
    rerender({ value: 'abc' });
    act(() => jest.advanceTimersByTime(200));
    expect(result.current).toBe('a');

    act(() => jest.advanceTimersByTime(50));
    expect(result.current).toBe('abc');
  });
});
