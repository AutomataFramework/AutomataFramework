import { atom } from 'nanostores'

/**
 * A draft of what the layout editor changes (Memento): `begin` copies what is kept, changes go to the copy, `save`
 * keeps it and `cancel` drops it, so nothing is kept until Save. With no draft begun, a change is kept at once.
 */
export function createDraft<Kept>(read: () => Kept, write: (kept: Kept) => void) {
  const draft = atom<Kept | null>(null)
  const now = (): Kept => draft.get() ?? read()
  return {
    /** The draft as a store: null while there is none. */
    store: draft,
    now,
    begin: (): void => draft.set(structuredClone(read())),
    change(how: (kept: Kept) => Kept): void {
      const next = how(now())
      if (draft.get() === null) write(next)
      else draft.set(next)
    },
    save(): void {
      const kept = draft.get()
      draft.set(null)
      if (kept !== null) write(kept)
    },
    cancel: (): void => draft.set(null),
  }
}
