import { gameTick } from '../numbers/timers.ts'
type Run = { readonly state: { readonly tick: number } }

type Identity = object | string | number
class Detached {
  readonly value: object
  constructor(value: object) {
    this.value = value
  }
}
type Track = { drawn: Map<Identity, (catchingUp: boolean) => unknown>; saved: Map<Identity, unknown> }

// Catch-up ticks resample the live sources drawn in the last frame.
export function motionHistory() {
  const tracks = new Map<object, Track>()
  let run: Run | undefined
  let continuity = -1
  let tick = -1
  let sampled = -1
  let nameOf: ((value: object) => string | null | undefined) | undefined
  let readStore: ((name: string) => unknown) | undefined

  function begin(view: Run, revision: number, lookup: typeof nameOf, read: typeof readStore) {
    readStore = read
    nameOf = lookup
    const next = gameTick(view)
    if (view !== run || revision !== continuity || (next !== tick && next !== sampled + 1)) {
      tracks.clear()
      sampled = -1
    }
    for (const [copy, track] of tracks) {
      if (track.drawn.size) track.drawn.clear()
      else tracks.delete(copy)
    }
    run = view
    continuity = revision
    tick = next
  }

  /** Another run's ticks are skipped, because `begin` drops these tracks before it draws that run. */
  function beforeTick(view: Run) {
    if (view !== run) return
    const next = gameTick(view)
    const catchingUp = next !== tick
    if (catchingUp && next !== sampled + 1) tracks.clear()
    sampled = next
    for (const { drawn, saved } of tracks.values()) {
      saved.clear()
      for (const [key, read] of drawn) saved.set(key, read(catchingUp))
    }
  }

  function previous<Source extends Identity, Value>(
    source: Source,
    copy: (source: Source) => Value,
    identity: Identity = source,
    sampling: 'live' | 'frame' = 'live',
    follow?: { kind?: string; value: object; replace(value: object): Source },
  ) {
    const direct = typeof source === 'object' ? nameOf?.(source) : undefined
    const path = direct === undefined && follow ? nameOf?.(follow.value) : direct
    if (path === null) return undefined
    const fields = path?.split('.')
    if (path) {
      const owner = direct === undefined ? (typeof identity === 'string' ? identity : follow?.kind) : undefined
      identity = '\0store:' + JSON.stringify([path, owner])
    }
    let track = tracks.get(copy)
    if (!track) {
      track = { drawn: new Map(), saved: new Map() }
      tracks.set(copy, track)
    }
    // Several parts can share a picking owner. They cannot all move from the last part.
    if (!fields && typeof identity === 'string' && track.drawn.has(identity)) {
      track.drawn.set(identity, () => undefined)
      return undefined
    }
    track.drawn.set(identity, (catchingUp) => {
      if (!fields) return catchingUp && sampling === 'frame' ? undefined : copy(source)
      let value = readStore?.(fields[0]!)
      for (let index = 1; index < fields.length; index++) {
        if (!value || typeof value !== 'object') return
        value = Reflect.get(value, fields[index]!)
      }
      if (!value || typeof value !== 'object') return
      if (direct === undefined && catchingUp && sampling === 'frame') return new Detached(value)
      return copy(direct === undefined ? follow!.replace(value) : (value as Source))
    })
    if (tick !== sampled + 1) return undefined
    const saved = track.saved.get(identity)
    return saved instanceof Detached && follow ? copy(follow.replace(saved.value)) : (saved as Value | undefined)
  }
  function clear() {
    tracks.clear()
    run = undefined
    nameOf = undefined
    readStore = undefined
  }
  return { begin, beforeTick, previous, clear }
}
