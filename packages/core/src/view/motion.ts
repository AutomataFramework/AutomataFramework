type Run = { readonly state: { readonly tick: number } }

type Identity = object | string | number
type Track = { drawn: Map<Identity, (catchingUp: boolean) => unknown>; saved: Map<Identity, unknown> }

// Catch-up ticks resample the live sources drawn in the last frame.
export function motionHistory() {
  const tracks = new Map<object, Track>()
  let run: Run | undefined
  let continuity = -1
  let tick = -1
  let sampled = -1

  function begin(view: Run, revision: number) {
    const next = view.state.tick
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
    const next = view.state.tick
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
  ) {
    let track = tracks.get(copy)
    if (!track) {
      track = { drawn: new Map(), saved: new Map() }
      tracks.set(copy, track)
    }
    // Several parts can share a picking owner. They cannot all move from the last part.
    if (typeof identity === 'string' && track.drawn.has(identity)) {
      track.drawn.set(identity, () => undefined)
      return undefined
    }
    track.drawn.set(identity, (catchingUp) => (catchingUp && sampling === 'frame' ? undefined : copy(source)))
    return tick === sampled + 1 ? (track.saved.get(identity) as Value | undefined) : undefined
  }
  function clear() {
    tracks.clear()
    run = undefined
  }
  return { begin, beforeTick, previous, clear }
}
