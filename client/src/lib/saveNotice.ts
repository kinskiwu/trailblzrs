export type SaveNotice = 'Trip saved' | 'Changes saved';

const SAVE_NOTICES: readonly SaveNotice[] = ['Trip saved', 'Changes saved'];

/** Reads the notice the save flow passes in the router state of the trip page. */
export const saveNoticeOf = (state: unknown): SaveNotice | undefined => {
  const notice = (state as { saveNotice?: unknown } | null)?.saveNotice;
  return SAVE_NOTICES.find((known) => known === notice);
};
