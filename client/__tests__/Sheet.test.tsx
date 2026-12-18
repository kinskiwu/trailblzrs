import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import Sheet from '../src/components/Sheet';

const Probe = () => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid='where'>{pathname + search}</output>
      <button onClick={() => navigate(-1)}>back</button>
      <button onClick={() => navigate('/trips?x=1')}>push</button>
    </>
  );
};

const inRouter = (ui: React.ReactElement) => (
  <MemoryRouter
    initialEntries={['/home', '/trips']}
    initialIndex={1}
  >
    <Probe />
    {ui}
  </MemoryRouter>
);

const SheetWithOpener = ({ historyEntry }: { historyEntry?: boolean }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open sheet</button>
      {open && (
        <Sheet
          title='Filters'
          historyEntry={historyEntry}
          onClose={() => setOpen(false)}
        >
          <button>Inside</button>
        </Sheet>
      )}
    </>
  );
};

const openSheet = () => {
  const opener = screen.getByRole('button', { name: 'Open sheet' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
};

describe('Sheet', () => {
  test('the page stays inert until the last of two overlapping sheets closes', () => {
    const page = document.createElement('main');
    document.body.append(page);
    const Stacked = ({
      first,
      second,
    }: {
      first: boolean;
      second: boolean;
    }) => (
      <>
        {first && (
          <Sheet
            title='First'
            onClose={jest.fn()}
          >
            a
          </Sheet>
        )}
        {second && (
          <Sheet
            title='Second'
            onClose={jest.fn()}
          >
            b
          </Sheet>
        )}
      </>
    );
    const { rerender, unmount } = render(
      inRouter(
        <Stacked
          first
          second={false}
        />,
      ),
    );
    rerender(
      inRouter(
        <Stacked
          first
          second
        />,
      ),
    );

    rerender(
      inRouter(
        <Stacked
          first={false}
          second
        />,
      ),
    );
    expect(page).toHaveAttribute('inert');

    rerender(
      inRouter(
        <Stacked
          first={false}
          second={false}
        />,
      ),
    );
    expect(page).not.toHaveAttribute('inert');
    unmount();
    page.remove();
  });

  test('shows a grabber above the title', () => {
    render(inRouter(<SheetWithOpener />));
    openSheet();

    expect(
      screen.getByRole('dialog').querySelector('[data-grabber]'),
    ).toBeInTheDocument();
  });

  test('Escape closes it', () => {
    render(inRouter(<SheetWithOpener />));
    openSheet();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('a backdrop click closes it', () => {
    render(inRouter(<SheetWithOpener />));
    openSheet();

    fireEvent.click(document.body.querySelector('[aria-hidden="true"]')!);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('focus moves into the sheet on open', () => {
    render(inRouter(<SheetWithOpener />));
    openSheet();

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  test('focus returns to the opener on close', () => {
    render(inRouter(<SheetWithOpener />));
    const opener = openSheet();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(opener).toHaveFocus();
  });

  test('closing leaves inert what was already inert', () => {
    const { container } = render(inRouter(<SheetWithOpener />));
    container.setAttribute('inert', '');
    const opener = screen.getByRole('button', { name: 'Open sheet' });
    fireEvent.click(opener);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(container).toHaveAttribute('inert');
  });

  test('the page behind it is inert while it is open, so Tab stays inside', () => {
    const { container } = render(inRouter(<SheetWithOpener />));
    openSheet();

    expect(container).toHaveAttribute('inert');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(container).not.toHaveAttribute('inert');
  });

  test('the title, close button and action sit outside the scrolling body', () => {
    render(
      inRouter(
        <Sheet
          title='Filters'
          onClose={() => {}}
          action={<button>Apply</button>}
        >
          <p>Long content</p>
        </Sheet>,
      ),
    );

    const body = screen.getByText('Long content').closest('.body');
    expect(body).not.toBeNull();
    expect(body).not.toContainElement(screen.getByRole('heading'));
    expect(body).not.toContainElement(
      screen.getByRole('button', { name: 'Close' }),
    );
    expect(body).not.toContainElement(
      screen.getByRole('button', { name: 'Apply' }),
    );
  });

  test('without an action there is no footer', () => {
    render(
      inRouter(
        <Sheet
          title='Filters'
          onClose={() => {}}
        >
          <p>Long content</p>
        </Sheet>,
      ),
    );

    expect(document.querySelector('.footer')).toBeNull();
  });

  test('the close button is the first control in the sheet', () => {
    render(inRouter(<SheetWithOpener />));
    openSheet();

    const first = screen
      .getByRole('dialog')
      .querySelector('button, a, input, select, textarea, [tabindex="0"]');

    expect(first).toBe(screen.getByRole('button', { name: 'Close' }));
  });

  describe('Back', () => {
    const where = () => screen.getByTestId('where');
    const press = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));

    test('Back closes the sheet and stays on the page', () => {
      render(inRouter(<SheetWithOpener />));
      openSheet();

      press('back');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(where()).toHaveTextContent('/trips');
    });

    test.each([
      [
        'the close button',
        () => fireEvent.click(screen.getByRole('button', { name: 'Close' })),
      ],
      ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
      [
        'the backdrop',
        () =>
          fireEvent.click(document.body.querySelector('[aria-hidden="true"]')!),
      ],
    ])('closing with %s removes its history entry', (_name, close) => {
      render(inRouter(<SheetWithOpener />));
      openSheet();

      close();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      press('back');

      expect(where()).toHaveTextContent('/home');
    });

    test('a footer button given the close function closes and removes the entry', () => {
      render(
        inRouter(
          <Sheet
            title='Filters'
            onClose={jest.fn()}
            action={(close) => <button onClick={close}>Apply</button>}
          >
            body
          </Sheet>,
        ),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
      press('back');

      expect(where()).toHaveTextContent('/home');
    });

    test('a sheet that manages its own history adds no entry', () => {
      render(inRouter(<SheetWithOpener historyEntry={false} />));
      openSheet();

      press('back');

      expect(where()).toHaveTextContent('/home');
    });

    test('a page change while it is open keeps it open; Back undoes the change, then closes it', () => {
      render(inRouter(<SheetWithOpener />));
      openSheet();

      press('push');
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      press('back');
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      press('back');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(where()).toHaveTextContent('/trips');
    });
  });

  describe('swipe down', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => jest.useRealTimers());

    const swipe = (target: Element, distance: number, durationMs: number) => {
      const pointer = { pointerId: 1, clientY: 300 };
      fireEvent.pointerDown(target, pointer);
      act(() => {
        jest.advanceTimersByTime(durationMs);
      });
      fireEvent.pointerMove(target, { ...pointer, clientY: 300 + distance });
      fireEvent.pointerUp(target, { ...pointer, clientY: 300 + distance });
    };
    const grabber = () =>
      screen.getByRole('dialog').querySelector('[data-grabber]')!;

    test.each([
      ['a long, slow drag of the grabber', 140, 1000, true],
      ['a short, fast flick', 40, 60, true],
      ['a short, slow drag', 40, 1000, false],
      ['a tap', 0, 50, false],
    ])('%s: closes is %s', (_name, distance, durationMs, closes) => {
      render(inRouter(<SheetWithOpener />));
      openSheet();

      swipe(grabber(), distance, durationMs);

      expect(!screen.queryByRole('dialog')).toBe(closes);
    });

    test('the sheet follows the finger, then springs back from a short drag', () => {
      render(inRouter(<SheetWithOpener />));
      openSheet();
      const sheet = screen.getByRole('dialog');

      fireEvent.pointerDown(grabber(), { pointerId: 1, clientY: 300 });
      fireEvent.pointerMove(grabber(), { pointerId: 1, clientY: 340 });
      expect(sheet.style.transform).toBe('translateY(40px)');

      fireEvent.pointerMove(grabber(), { pointerId: 1, clientY: 250 });
      expect(sheet.style.transform).toBe('translateY(0px)');

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      fireEvent.pointerUp(grabber(), { pointerId: 1, clientY: 340 });
      expect(sheet.style.transform).toBe('');
    });

    test('the header starts a drag, the body does not', () => {
      render(inRouter(<SheetWithOpener />));
      openSheet();

      swipe(screen.getByRole('heading'), 200, 1000);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      openSheet();
      swipe(screen.getByRole('button', { name: 'Inside' }), 200, 1000);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    test('a closing drag leaves the sheet where it was dropped', () => {
      render(
        inRouter(
          <Sheet
            title='Filters'
            onClose={jest.fn()}
          >
            body
          </Sheet>,
        ),
      );

      swipe(grabber(), 140, 1000);

      expect(screen.getByRole('dialog').style.transform).toBe(
        'translateY(140px)',
      );
    });
  });
});
