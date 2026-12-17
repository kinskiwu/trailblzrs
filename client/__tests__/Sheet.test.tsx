import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Sheet from '../src/components/Sheet';

const SheetWithOpener = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open sheet</button>
      {open && (
        <Sheet
          title='Filters'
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
      <Stacked
        first
        second={false}
      />,
    );
    rerender(
      <Stacked
        first
        second
      />,
    );

    rerender(
      <Stacked
        first={false}
        second
      />,
    );
    expect(page).toHaveAttribute('inert');

    rerender(
      <Stacked
        first={false}
        second={false}
      />,
    );
    expect(page).not.toHaveAttribute('inert');
    unmount();
    page.remove();
  });

  test('shows a grabber above the title', () => {
    render(<SheetWithOpener />);
    openSheet();

    expect(
      screen.getByRole('dialog').querySelector('[data-grabber]'),
    ).toBeInTheDocument();
  });

  test('Escape closes it', () => {
    render(<SheetWithOpener />);
    openSheet();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('a backdrop click closes it', () => {
    render(<SheetWithOpener />);
    openSheet();

    fireEvent.click(document.body.querySelector('[aria-hidden="true"]')!);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('focus moves into the sheet on open', () => {
    render(<SheetWithOpener />);
    openSheet();

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  test('focus returns to the opener on close', () => {
    render(<SheetWithOpener />);
    const opener = openSheet();

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(opener).toHaveFocus();
  });

  test('closing leaves inert what was already inert', () => {
    const { container } = render(<SheetWithOpener />);
    container.setAttribute('inert', '');
    const opener = screen.getByRole('button', { name: 'Open sheet' });
    fireEvent.click(opener);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(container).toHaveAttribute('inert');
  });

  test('the page behind it is inert while it is open, so Tab stays inside', () => {
    const { container } = render(<SheetWithOpener />);
    openSheet();

    expect(container).toHaveAttribute('inert');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(container).not.toHaveAttribute('inert');
  });

  test('the title, close button and action sit outside the scrolling body', () => {
    render(
      <Sheet
        title='Filters'
        onClose={() => {}}
        action={<button>Apply</button>}
      >
        <p>Long content</p>
      </Sheet>,
    );

    const body = screen.getByText('Long content').closest('.body');
    expect(body).not.toBeNull();
    expect(body).not.toContainElement(screen.getByRole('heading'));
    expect(body).not.toContainElement(
      screen.getByRole('button', { name: 'Done' }),
    );
    expect(body).not.toContainElement(
      screen.getByRole('button', { name: 'Apply' }),
    );
  });

  test('without an action there is no footer', () => {
    render(
      <Sheet
        title='Filters'
        onClose={() => {}}
      >
        <p>Long content</p>
      </Sheet>,
    );

    expect(document.querySelector('.footer')).toBeNull();
  });
});
