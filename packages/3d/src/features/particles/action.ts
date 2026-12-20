import type { RuleManager } from '@automataframework/core'
import { z } from 'zod'
import type { EffectSettings3D } from '../effect-settings/settings.ts'
import type { ResolvedScene3D } from '../scene-resolve/resolve.ts'
import { playEffect3D, type Effects3D } from './cues.ts'

export const effectActionParams3D = z.strictObject({
  effect: z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .describe('a particle effect name'),
  at: z
    .string()
    .regex(/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/)
    .describe('a scene object path'),
})
export const effectActions3D = { 'effect-3d': effectActionParams3D }

type Source = { effects: Effects3D; settings: EffectSettings3D; scene: ResolvedScene3D; tick: number }
export function registerEffectAction3D<Subject>(rules: RuleManager<Subject>, read: (subject: Subject) => Source) {
  rules.registerAction(
    'effect-3d',
    ({ subject }, params) => {
      const { effects, settings, scene, tick } = read(subject!)
      const { effect, at } = effectActionParams3D.parse(params)
      const object = scene.objects.find((item) => item.id === at)
      if (!object) throw new Error(`No scene object named "${at}".`)
      const { world } = object
      playEffect3D(effects, settings, tick, effect, { position3D: { x: world[12]!, y: world[13]!, z: world[14]! } })
    },
    effectActionParams3D,
  )
}
