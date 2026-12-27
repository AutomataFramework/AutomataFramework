/**
 * How many letters must change to turn `a` into `b` (Levenshtein).
 * @param a - First spelling.
 * @param b - Second spelling.
 */
export function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, n) => n)
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0] ?? 0
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j] ?? 0
      row[j] = Math.min(above + 1, (row[j - 1] ?? 0) + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }
  return row[b.length] ?? 0
}

/**
 * One known name within two letters of `name`, if there is exactly one.
 * @param name - Unrecognised spelling.
 * @param known - Valid names to compare.
 */
export function closeName(name: string, known: readonly string[]): string | undefined {
  const close = known.filter((one) => distance(name, one) <= 2)
  return close.length === 1 ? close[0] : undefined
}

/**
 * The end of an error about an unknown name: a space and `Closest names: "coin".`, or nothing when none is known.
 * @param name - Unrecognised spelling.
 * @param known - Candidate names to rank.
 */
export function closestNames(name: string, known: readonly string[]): string {
  const ranked = known.map((candidate) => ({ candidate, edits: distance(name, candidate) }))
  const least = ranked.reduce((best, { edits }) => Math.min(best, edits), Infinity)
  const closest = ranked.filter(({ edits }) => edits === least).map(({ candidate }) => `"${candidate}"`)
  return closest.length ? ` Closest names: ${closest.join(', ')}.` : ''
}
