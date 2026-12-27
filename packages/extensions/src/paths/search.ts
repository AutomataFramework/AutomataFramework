/** Provides adjacent places and their traversal costs. */
export type Neighbours = (place: number, visit: (next: number, cost: number) => void) => void
/** Lists the places on a route and its traversal cost. */
export type Route = { places: number[]; cost: number }

type Entry = { place: number; cost: number; estimate: number; total: number; previous: Entry | undefined }

function before(one: Entry, two: Entry): boolean {
  if (one.total !== two.total) return one.total < two.total
  if (one.estimate !== two.estimate) return one.estimate < two.estimate
  return one.place < two.place
}

function push(heap: Entry[], entry: Entry): void {
  let index = heap.length
  while (index > 0) {
    const parent = (index - 1) >>> 1
    if (!before(entry, heap[parent]!)) break
    heap[index] = heap[parent]!
    index = parent
  }
  heap[index] = entry
}

function pop(heap: Entry[]): Entry {
  const first = heap[0]!
  const last = heap.pop()!
  if (!heap.length) return first
  let index = 0
  while (index * 2 + 1 < heap.length) {
    let child = index * 2 + 1
    if (child + 1 < heap.length && before(heap[child + 1]!, heap[child]!)) child++
    if (!before(heap[child]!, last)) break
    heap[index] = heap[child]!
    index = child
  }
  heap[index] = last
  return first
}

function checkPlace(place: number): void {
  if (!Number.isSafeInteger(place) || place < 0) throw new Error('A place must be a whole number of 0 or more.')
}

/**
 * Cheapest route including both ends. The estimate must never exceed the remaining cost.
 * @param from - Starting place index.
 * @param to - Destination index.
 * @param neighbours - Supplies reachable neighbours.
 */
export function findRoute(
  from: number,
  to: number,
  neighbours: Neighbours,
  { estimate = () => 0, limit = 4096 }: { estimate?: (place: number) => number; limit?: number } = {},
): Route | null {
  checkPlace(from)
  checkPlace(to)
  if (!Number.isSafeInteger(limit) || limit < 0)
    throw new Error('The search limit must be a whole number of 0 or more.')
  if (limit === 0) return null
  const heap: Entry[] = []
  const best: Entry[] = []
  function offer(place: number, cost: number, previous?: Entry): void {
    if (cost >= (best[place]?.cost ?? Infinity)) return
    const remaining = estimate(place)
    if (!Number.isSafeInteger(remaining) || remaining < 0)
      throw new Error('A route estimate must be a whole number of 0 or more.')
    const total = cost + remaining
    if (!Number.isSafeInteger(total)) throw new Error('The estimated route cost is too large.')
    const entry = { place, cost, estimate: remaining, total, previous }
    best[place] = entry
    push(heap, entry)
  }
  offer(from, 0)
  let opened = 0
  while (heap.length && opened < limit) {
    const current = pop(heap)
    if (current !== best[current.place]) continue
    if (current.place === to) {
      const places: number[] = []
      for (let step: Entry | undefined = current; step; step = step.previous) places.push(step.place)
      return { places: places.toReversed(), cost: current.cost }
    }
    opened++
    neighbours(current.place, (next, cost) => {
      checkPlace(next)
      if (!Number.isSafeInteger(cost) || cost < 1) throw new Error('A step cost must be a whole number of 1 or more.')
      offer(next, current.cost + cost, current)
    })
  }
  return null
}
