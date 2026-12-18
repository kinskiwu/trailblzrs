const NPS_ORIGIN = 'https://www.nps.gov/';

// nps.gov resizes on `?width=`; 1000 px fills park detail and the itinerary cover at 2x on a phone, and one-column tablets upscale slightly.
export const CARD_IMAGE_WIDTH = 1000;

// Widest on-screen thumbnail is 46 px (map pin bubble); 96 px covers it at 2x.
export const FACE_IMAGE_WIDTH = 96;

// The map peek photo is 84 px wide; 168 px covers it at 2x.
export const PEEK_IMAGE_WIDTH = 168;

// A 2x phone downloads the cover at 1000w; the 720w trip card photo does not match its cache key.
export const COVER_IMAGE_WIDTHS = [CARD_IMAGE_WIDTH, 1600, 2400];

// The parks list thumbnail is 72 px wide; 144w covers 2x and 216w covers 3x.
export const ROW_IMAGE_WIDTH = 216;
export const ROW_IMAGE_WIDTHS = [144, ROW_IMAGE_WIDTH];

// A trip card is 350 px wide on a phone and 379 px on a desktop, with `object-fit: cover` cropping its height; 720w is about 2x at those widths.
export const TRIP_CARD_IMAGE_WIDTH = 480;
export const TRIP_CARD_IMAGE_WIDTHS = [TRIP_CARD_IMAGE_WIDTH, 720];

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
