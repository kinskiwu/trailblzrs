const EXPLORE_PATHS = new Set(['/', '/parks']);

export const activeTab = (pathname: string) =>
  EXPLORE_PATHS.has(pathname)
    ? '/'
    : pathname.startsWith('/trips/')
      ? '/trips'
      : pathname;
