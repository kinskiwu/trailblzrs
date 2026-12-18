import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import EmptyState from '../src/components/EmptyState';

describe('EmptyState', () => {
  test.each([
    ['full', 'lost', true],
    ['small', 'driver', true],
    ['compact', 'hug', true],
    ['inline', 'search', false],
    ['compact', undefined, true],
  ] as const)(
    '%s with the %s cat shows the button %s, and always the heading and body',
    (size, art, hasButton) => {
      const { container } = render(
        <MemoryRouter>
          <EmptyState
            size={size}
            art={art}
            heading='Nothing saved yet.'
            body='Tap the heart on a park to keep it here.'
            action={{ label: 'Explore parks', to: '/' }}
          />
        </MemoryRouter>,
      );
      const cat = container.querySelector('[data-cat]');

      expect(screen.getByText('Nothing saved yet.')).toBeInTheDocument();
      expect(
        screen.getByText('Tap the heart on a park to keep it here.'),
      ).toBeInTheDocument();
      expect(cat?.getAttribute('data-cat')).toBe(art);
      expect(
        screen.queryByRole('link', { name: 'Explore parks' }) !== null,
      ).toBe(hasButton);
    },
  );

  test('draws the cat as decorative, with a still frame under reduced motion', () => {
    const { container } = render(
      <EmptyState
        size='full'
        art='lost'
        heading="We can't find that page."
      />,
    );

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(
      container.querySelector(
        'source[media="(prefers-reduced-motion: reduce)"]',
      ),
    ).not.toBeNull();
  });
});
