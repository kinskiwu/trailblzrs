// generateSW serialises this function with toString(), so it must use no imports or module-level values.
export const isTripRequest = ({ url }: { url: URL }): boolean =>
  (url.pathname === '/api/trips' || url.pathname.startsWith('/api/trips/')) &&
  !url.pathname.endsWith('/route');
