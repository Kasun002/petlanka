/**
 * Unsent form values by application id, so Back and Forward do not lose them. Memory only: a reload does.
 * `version` names what was being filled in; a draft made for another one is thrown away.
 */
const drafts = new Map<string, { version: string; value: object }>();

export function readDraft<T extends object>(id: string, version: string): Partial<T> | undefined {
  if (drafts.get(id)?.version !== version) drafts.delete(id);
  return drafts.get(id)?.value as Partial<T> | undefined;
}

export function saveDraft<T extends object>(id: string, version: string, part: Partial<T>): void {
  drafts.set(id, { version, value: { ...readDraft<T>(id, version), ...part } });
}

export function dropDraft(id: string): void {
  drafts.delete(id);
}

/** For the end of a session: the next user must not see anything. */
export function clearDrafts(): void {
  drafts.clear();
}

// Another tab signed out or in (`key` is null when storage is cleared).
window.addEventListener('storage', ({ key }) => {
  if (key === 'user' || key === null) clearDrafts();
});
