export const formatDistance = (miles: number) =>
  miles < 1 ? '<1 mi' : `${Math.round(miles).toLocaleString('en-US')} mi`;
