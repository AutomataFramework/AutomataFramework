/**
 * What is held on the keys, the mouse and the touch buttons, with every change since the last read, in order. A game
 * sees only whether a button is down at each read, so one let go and pressed again in between needs a read that shows
 * it up. Without that, two presses look like one long one.
 */
export function createPresses() {
  const held = new Set<string>()
  let heldBefore = new Set<string>()
  let changes: { source: string; down: boolean }[] = []
  // Buttons with a press still to show. One each at most, so a long stall never plays back a burst of old taps.
  const owed = new Set<string>()

  /** How often the button these sources share went from up to down since the last read. */
  function pressed(sources: string[]): number {
    const on = new Set(sources.filter((source) => heldBefore.has(source)))
    let count = 0
    for (const { source, down } of changes) {
      if (!sources.includes(source)) continue
      if (down && on.size === 0) count += 1
      if (down) on.add(source)
      else on.delete(source)
    }
    return count
  }

  return {
    change(source: string, down: boolean): void {
      if (held.has(source) === down) return
      if (down) held.add(source)
      else held.delete(source)
      changes.push({ source, down })
    },
    /** True if this source went down since the last read, even if it is up again. */
    fresh: (source: string): boolean => changes.some((one) => one.down && one.source === source),
    /** Ignores a held source until it is let go and pressed again. */
    ignore: (source: string): void => void held.delete(source),
    /** Whether a button is down at this read. `steady` is true while something without events, as a pad, holds it. */
    read(button: string, sources: string[], steady: boolean, wasDown: boolean): boolean {
      const due = Number(owed.has(button)) + (steady ? 0 : pressed(sources))
      const down = due > 0 ? !wasDown : steady || sources.some((source) => held.has(source))
      if (due > Number(down)) owed.add(button)
      else owed.delete(button)
      return down
    },
    drop: (button: string): void => void owed.delete(button),
    next(): void {
      heldBefore = new Set(held)
      changes = []
    },
    forget(): void {
      owed.clear()
      this.next()
    },
  }
}
