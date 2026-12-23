import {
  type SimulationHost,
  type Game,
  type State,
  createSimulationHost,
  type createSaves,
  restoreState,
  serialize,
} from '@automataframework/core'

/** Only a slot loaded or autosaved in this playthrough belongs to it. */
export function retryPoint<GameState>(
  game: Game<GameState>,
  own: SimulationHost,
  saves: ReturnType<typeof createSaves>,
) {
  const canAutosave = (checkpoint: State<GameState>) => !checkpoint.outcome && (game.canAutosave?.(checkpoint) ?? true)
  let slot: string | undefined

  function read(current: State<GameState>): State<GameState> | undefined {
    if (slot === undefined || current.outcome !== 'lose') return
    // Reading a save replaces both the world's entities and the store behind current.game.
    const lost = game.retry && serialize(current)
    const loaded = saves.read(slot, own)
    if (!loaded.ok) return
    const checkpoint = loaded.value as State<GameState>
    if (!canAutosave(checkpoint)) return
    if (!lost || !game.retry) return checkpoint
    const separate = createSimulationHost('lost game')
    if (own.plan) separate.plan = own.plan
    try {
      const previous = restoreState(lost, separate)
      if (!previous.ok) throw new Error(`Missing trait "${previous.missing}" in the lost game.`)
      const next = game.retry(checkpoint, previous.state)
      // As with update, a spread copy leaves out the non-enumerable world and store.
      return next && next !== checkpoint ? Object.assign(checkpoint, next) : checkpoint
    } finally {
      separate.destroy()
    }
  }

  return {
    start(from?: string): void {
      slot = from
    },
    save(state: State<GameState>, write: (slot: string) => boolean): boolean {
      if (!canAutosave(state) || !write('auto')) return false
      slot = 'auto'
      return true
    },
    read(current: State<GameState>) {
      const next = read(current)
      if (!next) slot = undefined
      return next
    },
  }
}
