import { z } from 'zod'
import { registerPart } from '@automataframework/core'
import type { PhysicsEngine3D } from '../engine/engine.ts'
import { physics3D, type PhysicsSettings3D } from '../settings/settings.ts'
import { type WorldSnapshot, restoreWorld, saveWorld, startWorld, stepWorld, stopWorld } from '../world/world.ts'

export type SavedPhysics3D = WorldSnapshot & { format: 1 }

const handles = z.record(z.string(), z.number())
const snapshot = z.object({
  snapshot: z.string().min(1),
  bodies: handles,
  colliders: handles,
  grounds: z.record(z.string(), z.string()).default({}),
})

export function startPhysics3D(engine: PhysicsEngine3D, settings: PhysicsSettings3D = {}) {
  const { layers, gravity3D } = physics3D(settings)
  if (!startWorld(engine, layers, gravity3D)) return
  registerPart({
    step: stepWorld,
    save(state) {
      state.physics = { format: 1, ...saveWorld() } satisfies SavedPhysics3D
    },
    load(state) {
      const saved = state.physics as SavedPhysics3D | null
      if (saved === null) return
      if (saved?.format !== 1) throw new Error('This is not a save this game can read.')
      try {
        restoreWorld(snapshot.parse(saved))
      } catch {
        throw new Error('This save is damaged and cannot be read.')
      }
    },
    stop: stopWorld,
  })
}
