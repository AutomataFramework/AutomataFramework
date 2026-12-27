import type { Simulation } from '@automataframework/core'
import { resolveScene, type Scene3D } from '@automataframework/3d/scene'
import { createRuleMemory } from '@automataframework/core'
import { compileEnvironment, type Environment } from '@automataframework/worlds'
import { createWorldPlay } from '@automataframework/worlds/play'
import { createLife } from '@automataframework/extensions/life'
import { createLevels } from '@automataframework/extensions/levels'
import { addSceneBodies3D } from '@automataframework/physics'

export function harbour(simulation: Simulation) {
  const file = simulation.content<Environment>('environment3D', 'harbour')
  const built = compileEnvironment(file)
  const set = simulation.content<Scene3D>('scene3D', 'harbour-set')
  built.scene.objects.push(...set.objects)
  const scene = resolveScene(built.scene)
  return {
    ...built,
    pieces: file.pieces,
    mapPlane: file.map!,
    scene,
    sectors: file.sectors,
    gate: file.portals.find((item) => item.id === 'gate')!,
  }
}
export type Harbour = ReturnType<typeof harbour>

export function enter(simulation: Simulation, world: Harbour) {
  addSceneBodies3D(simulation, world.scene)
  return initialProgress()
}

export function initialProgress() {
  return {
    life: createLife(1, { level: 'levels', position2D: { x: 0, y: 3 } }),
    levels: createLevels('levels'),
    memory: createRuleMemory(),
    play: createWorldPlay(),
  }
}
