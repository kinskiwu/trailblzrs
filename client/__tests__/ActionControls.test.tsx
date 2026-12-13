import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import ActionControls from '../src/components/ActionControls';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';

const OUT_OF_RANGE_MESSAGE = 'Visit date must be within the next 7 days';

const daysFromToday = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

const DraftProbe = () => {
  const { visitDate, resetDraft } = useTripDraft();
  return (
    <>
      <output aria-label='Draft visit date'>{visitDate ?? 'none'}</output>
      <button
        type='button'
        onClick={resetDraft}
      >
        Reset draft
      </button>
    </>
  );
};

const renderControls = () =>
  render(
    <MemoryRouter>
      <TripDraftProvider>
        <ActionControls />
        <DraftProbe />
      </TripDraftProvider>
    </MemoryRouter>,
  );

const visitDateInput = () =>
  screen.getByLabelText<HTMLInputElement>('Visit date');

const typeDate = (value: string) =>
  fireEvent.change(visitDateInput(), { target: { value } });

const draftVisitDate = () =>
  screen.getByRole('status', { name: 'Draft visit date' }).textContent;

describe('ActionControls visit date', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 5, 15, 12) }));
  afterEach(() => jest.useRealTimers());

  test('keeps each partial year as typed and sets an in-range date', () => {
    renderControls();
    const target = daysFromToday(3);
    const [year, monthAndDay] = [target.slice(0, 4), target.slice(4)];

    [1, 2, 3].forEach((digits) => {
      const partial = `${year.slice(0, digits).padStart(4, '0')}${monthAndDay}`;
      typeDate(partial);

      expect(visitDateInput().value).toBe(partial);
      expect(draftVisitDate()).toBe('none');
    });

    typeDate(target);
    fireEvent.blur(visitDateInput());

    expect(visitDateInput().value).toBe(target);
    expect(draftVisitDate()).toBe(target);
    expect(visitDateInput()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(OUT_OF_RANGE_MESSAGE)).not.toBeInTheDocument();
  });

  test.each([
    ['yesterday', daysFromToday(-1), false],
    ['eight days out', daysFromToday(8), false],
    ['a partial year left on blur', '0002-06-15', true],
  ])('keeps %s in the field and says why', (_, value, leaveField) => {
    renderControls();
    typeDate(daysFromToday(2));

    typeDate(value);
    if (leaveField) fireEvent.blur(visitDateInput());

    expect(visitDateInput().value).toBe(value);
    expect(draftVisitDate()).toBe('none');
    expect(visitDateInput()).toHaveAttribute('aria-invalid', 'true');
    expect(visitDateInput()).toHaveAccessibleDescription(OUT_OF_RANGE_MESSAGE);
  });

  test.each([
    ['a set date', 1],
    ['a rejected date', 8],
  ])('clears %s from the field when the draft resets', (_, daysAhead) => {
    renderControls();
    typeDate(daysFromToday(daysAhead));

    fireEvent.click(screen.getByRole('button', { name: 'Reset draft' }));

    expect(visitDateInput().value).toBe('');
    expect(draftVisitDate()).toBe('none');
    expect(visitDateInput()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(OUT_OF_RANGE_MESSAGE)).not.toBeInTheDocument();
  });

  // Typed values and the stored date are day offsets, because the fake clock starts inside the test.
  test.each<[string, (number | string)[], number | null]>([
    ['a rejected date', [8], null],
    ['a partial year beside a stored date', [1, '0002-01-01'], 1],
  ])(
    'starts clean after leaving and returning with %s',
    (_, typedValues, shown) => {
      const Toggle = () => {
        const [open, setOpen] = useState(true);
        return (
          <>
            <button
              type='button'
              onClick={() => setOpen((current) => !current)}
            >
              toggle
            </button>
            {open && <ActionControls />}
          </>
        );
      };
      render(
        <MemoryRouter>
          <TripDraftProvider>
            <Toggle />
          </TripDraftProvider>
        </MemoryRouter>,
      );
      typedValues.forEach((value) =>
        typeDate(typeof value === 'number' ? daysFromToday(value) : value),
      );
      const toggle = () =>
        fireEvent.click(screen.getByRole('button', { name: 'toggle' }));

      toggle();
      toggle();

      expect(visitDateInput().value).toBe(
        shown === null ? '' : daysFromToday(shown),
      );
      expect(screen.queryByText(OUT_OF_RANGE_MESSAGE)).not.toBeInTheDocument();
    },
  );
});

describe('ActionControls state filter', () => {
  test('offers every state and territory code the park catalog uses', () => {
    renderControls();

    const codes = Array.from(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'State' })
        .options,
      (option) => option.value,
    ).filter(Boolean);

    expect(codes).toHaveLength(56);
    expect(codes).toEqual(
      expect.arrayContaining(['DC', 'PR', 'VI', 'GU', 'AS', 'MP', 'CA']),
    );
  });
});
