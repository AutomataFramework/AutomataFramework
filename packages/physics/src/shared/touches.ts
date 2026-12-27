type Pair = [string, string]
/** Identifies a body, area and phase of a planar contact. */
export type PhysicsTouch = { area: string; body: string; phase: 'enter' | 'stay' | 'leave' }
export type TouchState = { inside: Pair[]; touches: PhysicsTouch[] }

function compare([area, body]: Pair, [other, target]: Pair) {
  if (area !== other) return area < other ? -1 : 1
  return body === target ? 0 : body < target ? -1 : 1
}

export function nextTouches(
  bodies: Map<string, number>,
  previous: Pair[],
  visit: (handle: number, hit: (handle: number) => void) => void,
): TouchState {
  const names = new Map<number, string>()
  for (const [name, handle] of bodies) names.set(handle, name)
  const inside: Pair[] = []
  const hits = new Set<string>()
  for (const [area, handle] of bodies) {
    hits.clear()
    visit(handle, (other) => hits.add(names.get(other)!))
    for (const body of hits) inside.push([area, body])
  }
  inside.sort(compare)
  const touches: PhysicsTouch[] = []
  let before = 0,
    after = 0
  while (before < previous.length || after < inside.length) {
    const old = previous[before],
      next = inside[after]
    const order = !old ? 1 : !next ? -1 : compare(old, next)
    const [area, body] = order < 0 ? old! : next!
    touches.push({ area, body, phase: order < 0 ? 'leave' : order > 0 ? 'enter' : 'stay' })
    if (order <= 0) before++
    if (order >= 0) after++
  }
  return { inside, touches }
}
