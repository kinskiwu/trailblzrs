import { fireEvent, render, screen } from '@testing-library/react';
import RadioGroup from '../src/components/RadioGroup';

const OPTIONS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
] as const;

describe('RadioGroup', () => {
  test('each radio carries its value, is tied to its own label and reports its state', () => {
    const onChange = jest.fn();
    render(
      <RadioGroup
        label='Show trips'
        options={OPTIONS}
        value='upcoming'
        onChange={onChange}
      />,
    );

    OPTIONS.forEach(({ value, label }) => {
      const radio = screen.getByRole('radio', { name: label });
      expect(radio).toHaveAttribute('value', value);
      expect(
        document.querySelector(`label[for="${radio.id}"]`),
      ).toHaveTextContent(label);
    });
    expect(screen.getByRole('radio', { name: 'Upcoming' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Past' })).not.toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: 'Past' }));

    expect(onChange).toHaveBeenCalledWith('past');
  });
});
