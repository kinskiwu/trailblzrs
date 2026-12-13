const NPS_ORIGIN = 'https://www.nps.gov/';

// nps.gov resizes on `?width=`; 1000 px fills phone and desktop trip cards at 2x, and one-column tablet cards upscale slightly.
export const CARD_IMAGE_WIDTH = 1000;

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
