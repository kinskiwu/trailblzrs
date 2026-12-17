import { fireEvent, render, screen } from '@testing-library/react';
import LeaveOnField from '../src/components/LeaveOnField';

const OUT_OF_RANGE_MESSAGE = 'Leave on must be within the next 7 days';

const daysFromToday = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

const renderField = (value = '') => {
  const onChange = jest.fn();
  render(
    <LeaveOnField
      value={value}
      onChange={onChange}
    />,
  );
  return onChange;
};

const input = () => screen.getByLabelText<HTMLInputElement>('Leave on');

const typeDate = (value: string) =>
  fireEvent.change(input(), { target: { value } });

describe('LeaveOnField', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 5, 15, 12) }));
  afterEach(() => jest.useRealTimers());

  test('keeps each partial year as typed and reports an in-range date', () => {
    const onChange = renderField();
    const target = daysFromToday(3);
    const [year, monthAndDay] = [target.slice(0, 4), target.slice(4)];

    [1, 2, 3].forEach((digits) => {
      const partial = `${year.slice(0, digits).padStart(4, '0')}${monthAndDay}`;
      typeDate(partial);

      expect(input().value).toBe(partial);
    });
    expect(onChange).not.toHaveBeenCalled();

    typeDate(target);
    fireEvent.blur(input());

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(target);
    expect(input()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(OUT_OF_RANGE_MESSAGE)).not.toBeInTheDocument();
  });

  test.each([
    ['yesterday', daysFromToday(-1), false],
    ['eight days out', daysFromToday(8), false],
    ['a partial year left on blur', '0002-06-15', true],
  ])(
    'keeps %s in the field, says why and reports nothing',
    (_, value, leave) => {
      const onChange = renderField();

      typeDate(value);
      if (leave) fireEvent.blur(input());

      expect(input().value).toBe(value);
      expect(onChange).not.toHaveBeenCalled();
      expect(input()).toHaveAttribute('aria-invalid', 'true');
      expect(input()).toHaveAccessibleDescription(OUT_OF_RANGE_MESSAGE);
    },
  );
});
