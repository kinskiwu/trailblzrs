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

    expect(screen.getByRole('navigation', { name: 'Main' })).not.toHaveClass(
      'phoneHidden',
    );
    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute(
      'href',
      path,
    );
  });

  test.each(['/', '/parks', '/plan', '/trips/abc123'])(
    'steps aside on phones for the screen’s bottom action on %s',
    (path) => {
      renderAt(path);

      expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass(
        'phoneHidden',
      );
    },
  );

  test('every tab shows its name as visible text', () => {
    renderAt('/map');

    ['Home', 'Map', 'Plan', 'Trips'].forEach((name) => {
      expect(screen.getByText(name)).toHaveClass('caption');
    });
  });
});
