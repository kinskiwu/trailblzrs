export const mergeSearchParams = (
  previous: URLSearchParams,
  changes: Record<string, string | null>,
) => {
  const next = new URLSearchParams(previous);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
};
