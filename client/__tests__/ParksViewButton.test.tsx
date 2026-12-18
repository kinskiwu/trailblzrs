import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ParksViewButton from '../src/components/ParksViewButton';

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <ParksViewButton />
    </MemoryRouter>,
  );

describe('ParksViewButton', () => {
  test.each([
    ['/', 'Map'],
    ['/?view=map', 'List'],
  ])('at %s it shows a decorative icon before the label "%s"', (url, label) => {
    renderAt(url);
    const button = screen.getByRole('button', { name: label });
    const icon = button.querySelector('svg');

    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(button.firstElementChild).toBe(icon);
  });
});
