import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Pagination from '../src/components/Pagination';

describe('Pagination', () => {
  test.each([
    { path: '/', pageCount: 3, previous: false, next: true },
    { path: '/?page=2', pageCount: 3, previous: true, next: true },
    { path: '/?page=3', pageCount: 3, previous: true, next: false },
    { path: '/?q=yellow', pageCount: 1, previous: false, next: false },
    { path: '/?q=zzz', pageCount: 0, previous: false, next: false },
  ])(
    '$path of $pageCount pages: previous $previous, next $next',
    ({ path, pageCount, previous, next }) => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <Pagination pageCount={pageCount} />
        </MemoryRouter>,
      );

      expect(
        screen.getByRole('button', { name: 'Previous page' }),
      ).toHaveProperty('disabled', !previous);
      expect(screen.getByRole('button', { name: 'Next page' })).toHaveProperty(
        'disabled',
        !next,
      );
    },
  );
});
