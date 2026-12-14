const EXPLORE_PATHS = new Set(['/', '/parks', '/map']);

export const activeTab = (pathname: string) =>
  EXPLORE_PATHS.has(pathname) ? '/' : pathname;
