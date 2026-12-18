import { act, fireEvent, screen } from '@testing-library/react';

const ROW_HEIGHT = 60;

/** jsdom has no layout, so rows get stacked rects for the keyboard sensor to measure. */
export const stackRowRects = () =>
  jest
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: Element) {
      const row = this.closest('li');
      const top = row
        ? [...row.parentElement!.children].indexOf(row) * ROW_HEIGHT
        : 0;
      return new DOMRect(0, top, 300, ROW_HEIGHT);
    });

/** The sensor starts listening a frame after pick-up, and measures rows after a render. */
const nextFrame = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

export const dragWithKeyboard = async (
  parkName: string,
  key: 'ArrowUp' | 'ArrowDown',
) => {
  const handle = screen.getByRole('button', { name: `Reorder ${parkName}` });
  handle.focus();
  fireEvent.keyDown(handle, { code: 'Space', key: ' ' });
  await nextFrame();
  fireEvent.keyDown(document, { code: key, key });
  await nextFrame();
  fireEvent.keyDown(document, { code: 'Space', key: ' ' });
  await nextFrame();
};
