import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import TabBar from '../src/components/TabBar';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  );

describe('TabBar', () => {
  test.each(['/map', '/trips'])('shows on %s with that tab current', (path) => {
    renderAt(path);

    expect(screen.getByRole('navigation', { name: 'Main' })).toBeVisible();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute(
      'href',
      path,
    );
  });

  test.each(['/', '/parks', '/plan', '/trips/abc123'])(
    'is replaced by the screen’s bottom action on %s',
    (path) => {
      renderAt(path);

      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    },
  );
});
