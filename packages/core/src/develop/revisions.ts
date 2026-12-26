import { loadedKey, type Loaded } from '../content/load-game-content.ts'
import { origin, type ContentSet, type Snapshot } from '../content-set/snapshot.ts'
import type { Play } from '../replay/plays.ts'
import { editContent } from '../transactions/live.ts'
import { createSimulationHost } from '../world/host.ts'

/** Each transaction runs once on an isolated copy. Mementos can then pick their revision without replaying edits. */
export function revisions(content: ContentSet, file: Play) {
  if (!file.edits?.length) return
  const current = content as Snapshot
  const source = current[origin] as Pick<Loaded, 'manifest' | 'written' | 'kinds' | 'links' | 'locations'> | undefined
  if (!source) throw Error('Load the project files to replay content edits.')
  const loaded: Loaded = {
    ...source,
    current,
    files: { ...current.files },
    episodes: new Map(),
    episodesIn: new Set(),
    reloaded: new Set(),
  }
  const own = createSimulationHost('play edits')
  own.parts.set(loadedKey, loaded)
  const changes: { tick: number; files: ContentSet }[] = []
  const edits = structuredClone(file.edits)
  try {
    for (const { tick, transaction } of edits) {
      if (
        !Number.isSafeInteger(tick) ||
        tick < (changes.at(-1)?.tick ?? 0) ||
        tick > file.end.tick ||
        !editContent(own, transaction).ok
      )
        throw Error('Cannot replay edit "' + transaction.id + '" at tick ' + tick + '.')
      changes.push({ tick, files: loaded.current })
    }
  } finally {
    own.destroy()
  }
  return {
    edits,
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
