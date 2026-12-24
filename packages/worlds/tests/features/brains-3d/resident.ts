import { contentValue, createRuleManager, createRuleMemory, newState, ticksPerSecond } from '@automataframework/core'
import { createBrainRunner, brainKind, type BrainState } from '@automataframework/extensions/brains'
import { createWalk } from '@automataframework/extensions/paths'
import { addBody3D, bodyPosition3D, placeBody3D } from '@automataframework/physics'
import { compileEnvironment3D, createPathMap3D, registerWalkAction3D } from '../../../src/index.ts'
import { setPortal3D } from '../../../src/play.ts'
import { inHarbour, start } from '../../fixtures/harbour/game.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'

export const resident = contentValue(brainKind, {
  format: 1,
  kind: 'brain',
  id: 'porter',
  dayTicks: 240,
  near: { steps: 3, stepSize: 1 },
  schedule: [{ from: 0, want: 'deliver' }],
  wants: [
    {
      id: 'deliver',
      score: 0,
      tree: { type: 'sequence', children: [{ type: 'action', name: 'walk-to-3d', params: { place: 'yard' } }] },
    },
  ],
})

export async function deliveries() {
  const file = structuredClone(harbour)
  file.sectors[0]!.pieces = []
  file.portals.push({
    id: 'bypass',
    from: 'quay',
    to: 'yard',
    position3D: { x: 7, y: 0, z: 3 },
    size3D: { x: 1, y: 2, z: 1 },
  })
  const world = compileEnvironment3D(file)
  const map = createPathMap3D(world.paths, world.positions3D)
  const trips: string[][] = []
  await inHarbour((game, own) => {
    const { blockers } = newState(game, start, own).game
    const origin = map.positions3D[0]!
    addBody3D(own, 'porter', { type: 'kinematic', shapes: [{ shape: 'sphere', radius: 0.2 }] }, origin)
    for (const closed of [true, false]) {
      if (!closed) setPortal3D(own, blockers, 'gate', false)
      const subject = { map, blockers, position3D: { ...origin }, walk: createWalk(), speed: ticksPerSecond / 2 }
      const runner = createBrainRunner(createRuleManager<typeof subject>())
      registerWalkAction3D(runner, (value) => value)
      const brain: BrainState = { stack: [], path: [], waitUntil: 0 }
      const memory = createRuleMemory()
      const visited = ['quay']
      for (let tick = 0; tick < 60; tick++) {
        runner.update({ tick }, brain, resident, memory, subject, false)
        placeBody3D(own, 'porter', subject.position3D)
        const point = bodyPosition3D(own, 'porter')
        for (const [id, index] of map.places) {
          const place = map.positions3D[index]!
          if (point.x === place.x && point.y === place.y && point.z === place.z) visited.push(id)
        }
        if (subject.walk.goal === -1) break
      }
      trips.push(visited)
    }
  }, file)
  return trips
}
