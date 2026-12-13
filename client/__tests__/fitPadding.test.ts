import { fitPaddingFor } from '../src/lib/fitPadding';

const PADDING = { top: 40, right: 20, bottom: 60, left: 20 };

describe('fitPaddingFor', () => {
  test('keeps the padding on a map tall enough for it', () => {
    expect(fitPaddingFor(PADDING, 0.5, 400)).toEqual(PADDING);
  });

  test.each([
    { height: 100, top: 20, bottom: 30 },
    { height: 0, top: 0, bottom: 0 },
  ])(
    'shrinks top and bottom to the share of a $height px map',
    ({ height, top, bottom }) => {
      expect(fitPaddingFor(PADDING, 0.5, height)).toEqual({
        top,
        right: 20,
        bottom,
        left: 20,
      });
    },
  );
});
