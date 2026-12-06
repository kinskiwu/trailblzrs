export interface ShareTarget {
  share?: Navigator['share'];
  clipboard: Pick<Clipboard, 'writeText'>;
}

export type ShareNotice = { kind: 'status' | 'alert'; text: string };

const isCancelled = (error: unknown) =>
  error instanceof DOMException && error.name === 'AbortError';

export const shareTrip = async (
  tripId: string,
  target: ShareTarget = navigator,
): Promise<ShareNotice | undefined> => {
  const url = `${window.location.origin}/trips/${tripId}`;
  try {
    if (target.share) {
      await target.share({ title: 'Trailblzrs trip', url });
      return undefined;
    }
    await target.clipboard.writeText(url);
    return { kind: 'status', text: 'Link copied' };
  } catch (error) {
    return isCancelled(error)
      ? undefined
      : { kind: 'alert', text: "Couldn't share the trip link." };
  }
};
