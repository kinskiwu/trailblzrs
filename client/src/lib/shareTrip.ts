export interface ShareTarget {
  share?: Navigator['share'];
  clipboard?: Pick<Clipboard, 'writeText'>;
}

export type ShareResult = { kind: 'copied' } | { kind: 'manual'; url: string };

const isCancelled = (error: unknown) =>
  error instanceof DOMException && error.name === 'AbortError';

const copyLink = async (
  url: string,
  clipboard: ShareTarget['clipboard'],
): Promise<ShareResult> => {
  if (!clipboard) return { kind: 'manual', url };

  try {
    await clipboard.writeText(url);
    return { kind: 'copied' };
  } catch {
    return { kind: 'manual', url };
  }
};

export const shareTrip = async (
  tripId: string,
  tripTitle: string,
  target: ShareTarget = navigator,
): Promise<ShareResult | undefined> => {
  const url = `${window.location.origin}/trips/${tripId}`;
  if (!target.share) return copyLink(url, target.clipboard);

  try {
    await target.share({ title: `${tripTitle} · Trailblzrs`, url });
    return undefined;
  } catch (error) {
    return isCancelled(error) ? undefined : copyLink(url, target.clipboard);
  }
};
