type Seeded = { seed: number }
type Rolling = { readonly state: Seeded }

/** Draw a number from zero up to but excluding one from the run's saved random sequence.
 * @param simulation - Game whose random state advances.
 * @example `random(simulation)`
 */
export function random(simulation: Rolling): number {
  return draw(simulation.state)
}

/**
 * A separate stream for a sound or particle effect, independent of the game's dice.
 * @param seed - Initial state for the independent stream.
 */
export function seededRandom(seed: number): () => number {
  const state = { seed: seed | 0 }
  return () => draw(state)
}

function draw(state: Seeded) {
  state.seed = (state.seed + 0x6d2b79f5) | 0
  let t = state.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// The dice all roll on the one `random` and draw it exactly once, so a dice call moves a game's dice as one draw does.

/**
 * A whole number from `least` to `most`, both included.
 * @param state - Random state to advance.
 * @param least - Inclusive lower bound.
 * @param most - Inclusive upper bound.
 */
export const randomInteger = (state: Seeded, least: number, most: number): number =>
  least + Math.floor(draw(state) * (most - least + 1))

/**
 * One member of `list`, or undefined for an empty list (which still draws once).
 * @param state - Random state to advance.
 * @param list - Candidates to choose from.
 */
export function randomPick<Item>(state: Seeded, list: readonly Item[]): Item | undefined {
  return list[Math.floor(draw(state) * list.length)]
}

/**
 * True about `share` of the time: never at 0, always at 1.
 * @param simulation - Run supplying the random stream.
 * @param share - Probability of success.
 */
export const chance = (simulation: Rolling, share: number): boolean => random(simulation) < share
