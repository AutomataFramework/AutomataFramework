import { createBlockers } from '@automataframework/extensions/paths'
import { resolveScene3D, type Scene3D } from '@automataframework/3d/scene'
import { content, createRuleMemory } from '@automataframework/core'
import { compileEnvironment3D, type Environment3D } from '@automataframework/worlds'
import { createWorldPlay3D } from '@automataframework/worlds/play'
import { createLife } from '@automataframework/extensions/life'
import { createLevels } from '@automataframework/extensions/levels'
import { addSceneBodies3D, startPhysics3D, type PhysicsEngine3D } from '@automataframework/physics'
import type { Settings } from '../settings/settings.ts'

export function harbour() {
  const file = content<Environment3D>('harbour')
  const built = compileEnvironment3D(file)
  const set = content<Scene3D>('harbour-set')
  built.scene.objects.push(...set.objects)
  const scene = resolveScene3D(built.scene)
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

export function enter(engine: PhysicsEngine3D, settings: Settings, world: Harbour) {
  startPhysics3D(engine, settings.physics)
  addSceneBodies3D(world.scene)
  return {
    blockers: createBlockers(world.paths),
    life: createLife(1, { level: 'levels', position2D: { x: 0, y: 3 } }),
    levels: createLevels('levels'),
    memory: createRuleMemory(),
    play: createWorldPlay3D(),
  }
}
