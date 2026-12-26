import { animate } from '../clips/machine.ts'
import { z } from 'zod'
import { field } from '../fields/field.ts'
import { action } from './actions.ts'
import { gameTick } from '../numbers/timers.ts'
import { lerp } from '../numbers/numbers.ts'
import { hashText } from '../lib/hash-json.ts'
import { findSubject } from '../subjects/find.ts'
import type {
  Simulation,
  SimulationView,
  ActionCall,
  GameAction,
  Json,
  SubjectFinder,
  Impact,
} from '../engine/types.ts'
import { event, sharedObject } from '../engine/keys.ts'
import { request } from '../events/effects.ts'
const id = z.string().min(1)
const ticks = field(z.int().nonnegative().optional(), { label: 'Duration', unit: 'tick' })
const gain = field(z.number().nonnegative().optional(), { label: 'Strength', unitless: 'Light multiplier' })
export const sceneActionParams = {
  collider: z.strictObject({
    body: field(id, { label: 'Body' }),
    shape: field(z.union([z.literal('all'), z.int().nonnegative()]), {
      label: 'Shape',
      unitless: 'Index on this body',
    }),
    enabled: field(z.boolean(), { label: 'Enabled' }),
  }),
  animation: z.strictObject({
    who: field(id, { label: 'Who' }),
    name: field(id, { label: 'Parameter' }),
    value: field(z.union([z.number(), z.boolean()]), { label: 'Value', unitless: 'In the units of the parameter' }),
  }),
  light: z.strictObject({
    light: field(z.union([id, z.array(id).min(1)]), { label: 'Lights' }),
    on: field(z.boolean().optional(), { label: 'On' }),
    strength: gain,
    colour: field(
      z
        .string()
        .regex(/^#[a-f0-9]{6}$/i)
        .optional(),
      { label: 'Colour', control: 'colour' },
    ),
    ticks,
    flicker: field(z.int().nonnegative().optional(), { label: 'Flicker', unit: 'tick' }),
  }),
  weather: z.strictObject({
    atmosphere: field(id, { label: 'Atmosphere', reference: 'atmosphere3D' }),
    strength: field(z.number().min(0).max(1).optional(), { label: 'Strength', unit: 'share' }),
    ticks,
  }),
  show: z.strictObject({ thing: field(id, { label: 'Object' }), shown: field(z.boolean(), { label: 'Visible' }) }),
  effect: z.strictObject({
    emitter: field(id, { label: 'Emitter', reference: 'emitter' }),
    at: field(id, { label: 'At' }),
  }),
  door: z.strictObject({ door: field(id, { label: 'Door' }), open: field(z.boolean(), { label: 'Open' }), ticks }),
}

type Lighting = {
  weather?: { id: string; strength: number }
  flicker: Record<string, { normal: number; reduced: number }>
}
export const sceneLighting = sharedObject('sceneLighting', {
  create: (): Lighting => ({ flicker: {} }),
  save: (state) => (state.weather || Object.keys(state.flicker).length ? state : undefined),
  load: (value) => value as Lighting,
})
export const sceneEffects = request<{ emitter: string; impact: Impact }>('sceneEffects', 256)
export type SceneObjects = SubjectFinder & {
  lamp(simulation: Simulation, id: string): unknown
  change(simulation: Simulation, id: string, fields: { visible?: boolean; components?: Record<string, Json> }): void
}
function scene(simulation: Simulation, name: string) {
  const found = simulation.plan.subjects.find(
    (entry): entry is SceneObjects => 'change' in entry && !!entry.find(simulation as unknown as SimulationView, name),
  )
  if (!found) throw Error('No scene object named "' + name + '".')
  return found
}
function timed<Params extends { ticks?: number | undefined; flicker?: number | undefined }>(
  name: string,
  label: string,
  params: z.ZodType<Params>,
  apply: (simulation: Simulation, value: Params, call: ActionCall, share: number) => void,
) {
  return action({
    name,
    label,
    params,
    run(simulation, value, call) {
      const duration = Math.max(value.ticks ?? 0, value.flicker ?? 0)
      const now = gameTick(simulation)
      call.own.start ??= now
      const share = duration ? Math.min(1, (now - Number(call.own.start) + 1) / duration) : 1
      apply(simulation, value, call, share)
      return share === 1 ? 'done' : 'running'
    },
    finish(simulation, value, call) {
      apply(simulation, value, call, 1)
    },
  })
}
export const doorChanged = event<{ id: string; open: boolean }>('doorChanged')
export function doorAction(change: (simulation: Simulation, id: string, open: boolean) => void) {
  return timed('door', 'Set door', sceneActionParams.door, (simulation, { door, open }, _call, share) => {
    if (share === 1) change(simulation, door, open)
  })
}
function show(simulation: Simulation, { thing, shown }: z.infer<typeof sceneActionParams.show>) {
  scene(simulation, thing).change(simulation, thing, { visible: shown })
}
export const sceneActions: readonly GameAction[] = Object.freeze([
  action({
    name: 'animation',
    label: 'Set animation parameter',
    params: sceneActionParams.animation,
    run(simulation, params, call) {
      animate(simulation, params, call)
      return 'done'
    },
    finish: animate,
  }),
  action({
    name: 'show',
    label: 'Set visibility',
    params: sceneActionParams.show,
    run(simulation, value) {
      show(simulation, value)
      return 'done'
    },
    finish: show,
  }),
  action({
    name: 'effect',
    label: 'Start effect',
    params: sceneActionParams.effect,
    run(simulation, { emitter, at }, { player }) {
      const place = findSubject(simulation, at, player)?.place
      if (!place) throw Error('No effect position named "' + at + '".')
      simulation.emit(sceneEffects, {
        emitter,
        impact: 'z' in place ? { position3D: { ...place, z: Number(place.z) } } : { position2D: place },
      })
      return 'done'
    },
  }),
  timed(
    'weather',
    'Set weather',
    sceneActionParams.weather,
    (simulation, { atmosphere, strength = 1 }, call, share) => {
      const state = simulation.shared(sceneLighting)
      call.own.from ??= state.weather?.id === atmosphere ? state.weather.strength : 0
      state.weather = { id: atmosphere, strength: lerp(Number(call.own.from), strength, share) }
    },
  ),
  timed('light', 'Change lights', sceneActionParams.light, (simulation, value, { own }, share) => {
    for (const name of typeof value.light === 'string' ? [value.light] : value.light) {
      const target = scene(simulation, name)
      const lamp = target.lamp(simulation, name) as { id: string; lux?: number; lumens?: number } | undefined
      if (!lamp) throw Error('No light named "' + name + '".')
      const unit = lamp.lux === undefined ? 'lumens' : 'lux'
      const start = Number((own['start:' + name] ??= lamp[unit] ?? 0))
      const flickering = value.flicker && share < 1
      const power = flickering && !value.ticks ? start : lerp(start, start * (value.strength ?? 1), share)
      if (value.flicker) {
        const { flicker } = simulation.shared(sceneLighting)
        const age = gameTick(simulation) - Number(own.start)
        if (share === 1 || age >= value.flicker) delete flicker[lamp.id]
        else
          flicker[lamp.id] = {
            normal: Number(hashText(name + gameTick(simulation)) % 2n),
            reduced: Math.abs((2 * (age + 1)) / value.flicker - 1),
          }
      }
      target.change(simulation, name, {
        ...(value.on !== undefined && (value.on || share === 1) && { visible: value.on }),
        components: {
          light3D: { [unit]: power, ...(value.colour && !flickering && { colour: value.colour }) },
        },
      })
    }
  }),
])
