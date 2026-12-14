import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import { useScrollToTopOnNewPage } from '../src/lib/useScrollToTopOnNewPage';

const Shell = () => {
  useScrollToTopOnNewPage();
  const navigate = useNavigate();
  return (
    <>
      <button
        type='button'
        onClick={() => navigate('/trips')}
      >
        Push
      </button>
      <button
        type='button'
        onClick={() => navigate('/trips', { replace: true })}
      >
        Replace
      </button>
      <button
        type='button'
        onClick={() => navigate('/parks?q=yose', { replace: true })}
      >
        Search
      </button>
      <button
        type='button'
        onClick={() => navigate('/parks?view=map')}
      >
        Show map
      </button>
      <button
        type='button'
        onClick={() => navigate(-1)}
      >
        Back
      </button>
    </>
  );
};

const renderShell = () =>
  render(
    <MemoryRouter initialEntries={['/plan', '/parks']}>
      <Shell />
    </MemoryRouter>,
  );

describe('useScrollToTopOnNewPage', () => {
  let scrollTo: jest.SpyInstance;

  beforeEach(() => {
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    scrollTo.mockRestore();
  });

  test.each(['Push', 'Replace'])(
    'a %s to a new path scrolls to the top',
    (button) => {
      renderShell();

      fireEvent.click(screen.getByRole('button', { name: button }));

      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    },
  );

  test.each(['Search', 'Show map', 'Back'])(
    'the first page and a %s keep the scroll position',
    (button) => {
      renderShell();

      fireEvent.click(screen.getByRole('button', { name: button }));

      expect(scrollTo).not.toHaveBeenCalled();
    },
  );
});
