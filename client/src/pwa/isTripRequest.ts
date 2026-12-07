// generateSW serialises this function with toString(), so it must use no imports or module-level values.
export const isTripRequest = ({ url }: { url: URL }): boolean =>
  /^\/api\/trips(\/[^/]+)?$/.test(url.pathname);
