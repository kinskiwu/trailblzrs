const NPS_ORIGIN = 'https://www.nps.gov/';

// nps.gov resizes on `?width=`; 1000 px fills phone and desktop trip cards at 2x, and one-column tablet cards upscale slightly.
export const CARD_IMAGE_WIDTH = 1000;

// Widest on-screen thumbnail is 46 px (map pin bubble); 96 px covers it at 2x.
export const FACE_IMAGE_WIDTH = 96;

// The map peek photo is 84 px wide; 168 px covers it at 2x.
export const PEEK_IMAGE_WIDTH = 168;

// 1000 px matches trip cards, so 2x phones reuse their cached photo.
export const COVER_IMAGE_WIDTHS = [CARD_IMAGE_WIDTH, 1600, 2400];

// Shelf cards are 160 px wide on phones and a third of the page (373 px at 1200) on desktop; 480 is the plain `src`.
export const SHELF_IMAGE_WIDTH = 480;
export const SHELF_IMAGE_WIDTHS = [320, SHELF_IMAGE_WIDTH, 800];

const isNpsImage = (image: string) => image.startsWith(NPS_ORIGIN);

const resized = (image: string, width: number) => {
  const url = new URL(image);
  url.searchParams.set('width', String(width));
  return url.toString();
};

export const npsImageUrl = (image: string, width: number) =>
  isNpsImage(image) ? resized(image, width) : image;

export const npsImageSrcSet = (image: string, widths: readonly number[]) =>
  isNpsImage(image)
    ? widths.map((width) => `${resized(image, width)} ${width}w`).join(', ')
    : undefined;
