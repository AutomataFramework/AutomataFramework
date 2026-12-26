import { testStateSchema } from '../develop/test-state.ts'
import { debugSession, advanceRecorded } from '../develop/module.ts'
import type { TimeTravel } from '../develop/travel.ts'
import type { Simulation } from '../engine/types.ts'
import { loadedIn } from '../content/load-game-content.ts'
import type { Play } from '../replay/plays.ts'
import { serialize } from '../runtime/serialize.ts'
import { createSaves } from '../saves/saves.ts'
import { restartSimulation, runOf, stopSimulation } from '../simulation/run.ts'
import { createSimulationHost, type Command } from '../world/host.ts'
import type { Start } from '../world/types.ts'
import type { edits } from './content.ts'

// Presets live beside public/ and are served by the authenticated development server.
async function read(parent: HTMLElement, folder: string, name: string) {
  const path = name.endsWith('.json') ? name : folder + '/' + name + '.json'
  if (!path.startsWith(folder + '/') || !/^([a-zA-Z0-9_-]+\/)+[a-zA-Z0-9_-]+\.json$/.test(path))
    throw Error('Choose a file in ' + folder + '.')
  const page = parent.ownerDocument?.defaultView
  if (!page) throw Error('Open the game in its development page to load a preset file.')
  const response = await page.fetch('./' + path, { redirect: 'error', mode: 'same-origin' })
  if (!response.ok) throw Error('Cannot open ' + path + '.')
  return response.json()
}

export async function preset(
  parent: HTMLElement,
  simulation: Simulation,
  time: TimeTravel,
  content: ReturnType<typeof edits>,
  value: unknown,
  mayWrite: () => boolean,
) {
  const { from } = testStateSchema.parse(typeof value === 'string' ? await read(parent, 'tests/states', value) : value)
  const run = runOf(simulation)
  const game = loadedIn(run.own)?.manifest.id ?? simulation.plan.id
  content.cancel()
  if ('save' in from) {
    const file = await read(parent, 'saves', from.save)
    if ((file.version ?? 1) !== from.version) throw Error('Unexpected save version.')
    const host = createSimulationHost()
    try {
      host.plan = simulation.plan
      const store = { get: () => JSON.stringify(file), set() {}, remove() {} }
      const restored = createSaves(store, game, () => 0, simulation.plan.version, host).read('1', host)
      if (!restored.ok) throw Error(restored.problems[0]!.message)
      const saved = serialize(restored.value)
      stopSimulation(simulation)
      const result = run.load(saved)
      if (!result.ok) throw Error('Missing trait or scene "' + result.missing + '".')
      time.pause()
    } finally {
      host.destroy()
    }
    return
  }
  if ('play' in from) {
    const play = (await read(parent, 'plays', from.play)) as Play
    if (play.game && play.game !== game) throw Error('This play belongs to another game.')
    if (from.tick > play.end.tick) throw Error('The play ends before this tick.')
    const {
      format: _format,
      id: _id,
      game: _game,
      build: _build,
      runs,
      end: _end,
      edits: changes = [],
      ...start
    } = play
    if (changes.length && !mayWrite()) throw Error('Remote access refused.')
    restartSimulation(simulation, start as Start)
    time.pause()
    let index = 0
    function apply() {
      while (changes[index]?.tick === time.tick) {
        const change = changes[index++]!
        if (!content.methods['content.submit'](change.transaction).ok)
          throw Error('Cannot replay edit ' + change.transaction.id)
      }
    }
    apply()
    for (const [count, inputs] of runs) {
      for (let step = 0; step < count && time.tick < from.tick; step++) {
        const at = time.tick
        advanceRecorded(run.own, structuredClone(inputs))
        if (time.tick === at) throw Error('The play stopped early.')
        apply()
      }
      if (time.tick === from.tick) return
    }
    if (time.tick !== from.tick) throw Error('The play stopped early.')
    return
  }
  restartSimulation(simulation, from.start as Start)
  time.pause()
  for (const entry of from.commands.toSorted((left, right) => left.tick - right.tick)) {
    time.step(entry.tick - time.tick)
    debugSession(run.own).commands.enqueue(entry.command as Command)
  }
  if (from.commands.length) time.step()
}
