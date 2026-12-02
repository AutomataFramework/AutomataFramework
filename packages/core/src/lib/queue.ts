/**
 * A list a game writes requests in and the page takes them from (Event Queue). Nobody takes it in Node or a replay,
 * so it keeps no more than the newest `limit`.
 */
export type BoundedQueue<T> = {
  push(item: T): void
  includes(item: T): boolean
  /** Hands over everything since the last call, and forgets it. */
  take(): T[]
}

export function boundedQueue<T>(limit: number): BoundedQueue<T> {
  const items: T[] = []
  return {
    push(item) {
      items.push(item)
      if (items.length > limit) items.shift()
    },
    includes: (item) => items.includes(item),
    take: () => items.splice(0),
  }
}
