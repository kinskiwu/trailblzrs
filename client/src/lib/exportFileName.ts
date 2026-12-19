import slugify from 'slugify';

export const exportFileName = (
  tripName: string | undefined,
  startDate: string,
  extension: string,
) => {
  const words = (tripName ?? '').replace(/[_.]/g, ' ');
  const slug = slugify(words, { lower: true, strict: true });
  return `${slug ? `${slug}-` : ''}${startDate}.${extension}`;
};
