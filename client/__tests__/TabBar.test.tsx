import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import TabBar from '../src/components/TabBar';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>,
  );

const mainNav = () => screen.getByRole('navigation', { name: 'Main' });

describe('TabBar', () => {
  test.each([
    ['/', '/'],
    ['/parks', '/'],
    ['/?view=map&state=UT', '/?view=map&state=UT'],
    ['/saved', '/saved'],
    ['/trips', '/trips'],
    ['/trips/abc123', '/trips'],
  ])('shows on %s with the tab linking to %s current', (path, href) => {
    renderAt(path);

    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute(
      'href',
      href,
    );
  });

  test('shows on the plan page with no tab current', () => {
    renderAt('/plan');

    expect(mainNav()).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { current: 'page' }),
    ).not.toBeInTheDocument();
  });

  test('every tab shows its name as visible text', () => {
    renderAt('/?view=map');

    ['Explore', 'Saved', 'Trips'].forEach((name) => {
      expect(screen.getByText(name)).toHaveClass('caption');
    });
  });

  test('the Explore tab draws a paw and keeps its name', () => {
    renderAt('/');

    const explore = screen.getByRole('link', { name: 'Explore' });
    const paw = explore.querySelector('svg');
    expect(paw).toHaveAttribute('aria-hidden', 'true');
    expect(within(explore).getByText('Explore')).toHaveClass('caption');
    expect(paw?.querySelectorAll('ellipse')).toHaveLength(4);
    expect(paw?.querySelectorAll('path')).toHaveLength(1);
  });

  test('the current tab sits on a mint pill with dark text', () => {
    const css = readFileSync(
      join(process.cwd(), 'src/components/TabBar.module.css'),
      'utf8',
    );
    const current = css.match(/\.tab\[aria-current='page'\]\s*\{([^}]*)\}/);

    expect(current?.[1]).toMatch(/background:\s*var\(--highlight\)/);
    expect(current?.[1]).toMatch(/color:\s*var\(--on-highlight\)/);
  });
});
