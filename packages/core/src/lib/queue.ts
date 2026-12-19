/**
 * A list a game writes requests in and the page takes them from (Event Queue). Nobody takes it in Node or a replay,
 * so it keeps no more than the newest `limit`.
 */
export type BoundedQueue<Item> = {
  push(item: Item): void
  find(matches: (item: Item) => boolean): Item | undefined
  some(matches: (item: Item) => boolean): boolean
  /** Hands over everything since the last call, and forgets it. */
  take(): Item[]
}

export function boundedQueue<Item>(limit: number): BoundedQueue<Item> {
  const items: Item[] = []
  return {
    push(item) {
      items.push(item)
      if (items.length > limit) items.shift()
    },
    find: (matches) => items.find(matches),
    some: (matches) => items.some(matches),
    take: () => items.splice(0),
  }
}
