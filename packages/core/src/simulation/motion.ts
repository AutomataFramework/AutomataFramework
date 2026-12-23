type Run = { readonly state: { readonly tick: number } }

type Identity = object | string | number
type Track = { drawn: Map<Identity, () => unknown>; saved: Map<Identity, unknown> }

// Catch-up ticks resample the live sources drawn in the last frame.
export function motionHistory() {
  const tracks = new Map<object, Track>()
  let state: Run['state'] | undefined
  let continuity = -1
  let tick = -1
  let sampled = -1

  function begin(view: Run, revision: number) {
    const next = view.state.tick
    if (view.state !== state || revision !== continuity || (next !== tick && next !== sampled + 1)) {
      tracks.clear()
      sampled = -1
    }
    for (const [copy, track] of tracks) {
      if (track.drawn.size) track.drawn.clear()
      else tracks.delete(copy)
    }
    state = view.state
    continuity = revision
    tick = next
  }

  function beforeTick(view: Run) {
    if (view.state !== state || (view.state.tick !== tick && view.state.tick !== sampled + 1)) tracks.clear()
    sampled = view.state.tick
    for (const { drawn, saved } of tracks.values()) {
      saved.clear()
      for (const [key, read] of drawn) saved.set(key, read())
    }
  }

  function previous<Source extends Identity, Value>(
    source: Source,
    copy: (source: Source) => Value,
    identity: Identity = source,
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
    track.drawn.set(identity, () => copy(source))
    return tick === sampled + 1 ? (track.saved.get(identity) as Value | undefined) : undefined
  }
  function clear() {
    tracks.clear()
    state = undefined
  }
  return { begin, beforeTick, previous, clear }
}
