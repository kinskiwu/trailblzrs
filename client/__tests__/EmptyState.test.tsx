import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import EmptyState from '../src/components/EmptyState';

describe('EmptyState', () => {
  test.each([
    ['full', true, true],
    ['small', true, true],
    ['compact', false, true],
    ['inline', false, false],
  ] as const)(
    '%s shows the art %s and the button %s, and always the heading and body',
    (size, hasArt, hasButton) => {
      const { container } = render(
        <MemoryRouter>
          <EmptyState
            size={size}
            heading='Nothing saved yet.'
            body='Tap the heart on a park to keep it here.'
            action={{ label: 'Explore parks', to: '/' }}
          />
        </MemoryRouter>,
      );

      expect(screen.getByText('Nothing saved yet.')).toBeInTheDocument();
      expect(
        screen.getByText('Tap the heart on a park to keep it here.'),
      ).toBeInTheDocument();
      expect(container.querySelector('img') !== null).toBe(hasArt);
      expect(
        screen.queryByRole('link', { name: 'Explore parks' }) !== null,
      ).toBe(hasButton);
    },
  );
});
