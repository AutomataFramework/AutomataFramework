import { loadedKey, type Loaded } from '../content/load-game-content.ts'
import { origin, type ContentSet, type Snapshot } from '../content-set/snapshot.ts'
import type { Play } from '../replay/plays.ts'
import { invertTransaction } from '../transactions/apply.ts'
import type { Transaction } from '../edits/types.ts'
import { editContent } from '../transactions/live.ts'
import { createSimulationHost } from '../world/host.ts'

export function copy(current: Snapshot): Loaded {
  const source = current[origin] as Pick<Loaded, 'manifest' | 'written' | 'kinds' | 'links' | 'locations'> | undefined
  if (!source) throw Error('Load the project files to replay content edits.')
  return {
    ...source,
    current,
    files: { ...current.files },
    episodes: new Map(),
    episodesIn: new Set(),
    reloaded: new Set(),
  }
}

/** Each transaction runs once on an isolated copy. Mementos can then pick their revision without replaying edits. */
export function revisions(content: ContentSet, file: Play) {
  if (!file.edits?.length) return
  const loaded = copy(content as Snapshot)
  const own = createSimulationHost('play edits')
  own.parts.set(loadedKey, loaded)
  const record = liveRevisions(content)
  const edits = structuredClone(file.edits)
  try {
    for (const { tick, transaction } of edits) {
      if (
        !Number.isSafeInteger(tick) ||
        tick < (record.edits.at(-1)?.tick ?? 0) ||
        tick > file.end.tick ||
        !editContent(own, transaction).ok
      )
        throw Error('Cannot replay edit "' + transaction.id + '" at tick ' + tick + '.')
      record.add(tick, transaction, loaded.current)
    }
  } finally {
    own.destroy()
  }
  return record
}

export function liveRevisions(content: ContentSet) {
  const changes: { tick: number; files: ContentSet }[] = []
  const edits: NonNullable<Play['edits']> = []
  function add(tick: number, transaction: Transaction, files: ContentSet) {
    changes.push({ tick, files })
    edits.push({ tick, transaction })
  }
  let pending: { transaction: Transaction; files: ContentSet; before: ContentSet } | undefined
  let restore: ((tick: number) => void) | undefined
  function cancel(tick: number) {
    restore?.(tick)
    restore = undefined
    pending = undefined
  }
  return {
    edits,
    add,
    cancel,
    preview(tick: number, transaction: Transaction, files: ContentSet, before: ContentSet) {
      cancel(tick)
      pending = { transaction, files, before }
    },
    // A paused drag only enters the recording when a tick actually reads its content.
    before(tick: number) {
      if (!pending) return
      const { transaction, files, before } = pending
      pending = undefined
      add(tick, transaction, files)
      restore = (at) => add(at, invertTransaction(transaction, 'cancel-' + transaction.id, files.revision), before)
    },
    at: (tick: number) => changes.findLast((change) => change.tick <= tick)?.files ?? content,
    after(tick: number, apply: (files: ContentSet) => void) {
      for (const change of changes) if (change.tick === tick) apply(change.files)
    },
    cut(tick: number) {
      while (changes.length && changes.at(-1)!.tick > tick) {
        changes.pop()
        edits.pop()
      }
    },
  }
}
