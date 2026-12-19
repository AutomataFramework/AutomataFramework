/**
 * Where the focus was on each screen the player left for another (Memento): given back only when Back returns to it.
 * A screen reached any other way starts on its first part, and play starting forgets every place.
 */
export function createPlaces() {
  const kept = new Map<string, number>()
  return {
    /** The screen `name` was left for another with its part number `at` focused (-1: none). */
    leave(name: string, at: number): void {
      if (at >= 0) kept.set(name, at)
      else kept.delete(name)
    },
    /** The part number to focus on arriving at `name`: the one kept when Back brought the player here, else 0. */
    arrive(name: string, byBack: boolean): number {
      const at = byBack ? (kept.get(name) ?? 0) : 0
      kept.delete(name)
      return at
    },
    forget: (): void => kept.clear(),
  }
}
