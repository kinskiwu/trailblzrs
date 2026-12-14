// generateSW serialises this function with toString(), so it must use no imports or module-level values.
export const isParkFacilitiesRequest = ({ url }: { url: URL }): boolean =>
  /^\/api\/parks\/[^/]+\/facilities$/.test(url.pathname);
