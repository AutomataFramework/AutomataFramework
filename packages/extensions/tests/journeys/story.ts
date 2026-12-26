import { createEngine, createSimulation, step, serialize, restoreState, hashState } from '@automataframework/core'
import { directorModule, type DirectorFiles } from '@automataframework/extensions/director'

export async function story(files: DirectorFiles) {
  const director = directorModule(files)
  const { plan, content } = await createEngine().add(director).build()
  using game = createSimulation(plan, content, { players: 1, seed: 7 })
  step(game, [])
  const first = director.phase(game)
  const saved = structuredClone(serialize(game))
  function finish() {
    for (let ticks = 0; ticks < 500; ticks++) step(game, [])
    return { phase: director.phase(game), hash: hashState(game) }
  }
  const played = finish()
  if (!restoreState(saved, game).ok) throw Error('Cannot load the crossing.')
  return { first, played, loaded: finish() }
}
