import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { usePageHeading } from '../src/lib/usePageHeading';

const StartPage = () => {
  const headingRef = usePageHeading('Start');
  return (
    <>
      <h1
        ref={headingRef}
        tabIndex={-1}
      >
        Start heading
      </h1>
      <Link to='/next'>Next</Link>
    </>
  );
};

const LoadingPage = () => {
  const headingRef = usePageHeading('Next');
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState(false);
  if (!loaded)
    return (
      <p
        ref={headingRef}
        tabIndex={-1}
      >
        Loading...
        <button
          type='button'
          onClick={() => setLoaded(true)}
        >
          Finish loading
        </button>
      </p>
    );
  return (
    <>
      <h1
        ref={headingRef}
        tabIndex={-1}
      >
        Next heading
      </h1>
      <button
        type='button'
        onClick={() => navigate(-1)}
      >
        Back
      </button>
    </>
  );
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path='/'
          element={<StartPage />}
        />
        <Route
          path='/next'
          element={<LoadingPage />}
        />
      </Routes>
    </MemoryRouter>,
  );

describe('usePageHeading', () => {
  test('titles the first page and focuses its heading', () => {
    renderAt('/');

    expect(document.title).toBe('Start · Trailblzrs');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Start heading' }),
    ).toHaveFocus();
  });

  test('focuses the heading without scrolling', () => {
    const focus = jest.spyOn(HTMLElement.prototype, 'focus');

    try {
      renderAt('/');

      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      focus.mockRestore();
    }
  });

  test('after a navigation, focuses the new page heading, then its loaded heading', () => {
    renderAt('/');

    fireEvent.click(screen.getByRole('link', { name: 'Next' }));

    expect(document.title).toBe('Next · Trailblzrs');
    expect(screen.getByText('Loading...')).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Finish loading' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Next heading' }),
    ).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(document.title).toBe('Start · Trailblzrs');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Start heading' }),
    ).toHaveFocus();
  });
});
