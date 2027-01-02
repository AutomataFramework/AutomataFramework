import { dot, normalize3D, sine, subtract3D, type Vector3D } from '@automataframework/core'
import { lightColour, type Light } from '../materials/light.ts'
import type { LinearColour } from '../materials/colour.ts'
import type { LoweredPass } from '../look/adapter.ts'
import { lampRows, pointLimit, retroPointLimit } from '../shaders/shared/lamps.ts'
import { floatsPerRow } from '../shaders/shared/layout.ts'

export type AreaLight = Extract<Light, { type: 'area' }>
type LampPower = { readonly retro: number; readonly physical: number }
export const lampPower = (lumens: number): LampPower => ({ retro: lumens / 1000, physical: lumens })
export const lampCapacity = { retro: retroPointLimit, physical: pointLimit } as const
export const lampCutReasons = {
  level: 'The quality level draws fewer lamps.',
  capacity: 'The light of this look holds fewer lamps.',
} as const

/** A local light with independent retro strength and physical flux in lumens. */
export type LookLamp = {
  readonly id: string
  readonly position3D: Vector3D
  readonly range: number
  readonly colour: LinearColour
  readonly power: LampPower
  readonly axis3D: Vector3D
  readonly cone: { readonly inner: number; readonly outer: number }
  readonly lamp: 'exterior' | 'interior' | 'none'
  readonly shadow: boolean
  readonly flicker?: { readonly amount: number; readonly speed: number; readonly seed: number }
  /** Strength samples from the axis to the outer half-angle. */
  readonly profile?: readonly number[]
  /** Rectangular rows of projected strengths, starting at the top left. */
  readonly cookie?: readonly (readonly number[])[]
  readonly reserved: readonly [number, number]
}

const origin = { x: 0, y: 0, z: 0 }
/**
 * Creates a local lantern for either lighting model.
 * @param position3D - Light origin.
 * @param lamp - Which film gain to apply.
 * @param lumens - Luminous flux.
 * @param range - Light reach in metres.
 * @param colour - Emitted linear colour.
 */
export function lantern(
  position3D: Vector3D,
  lamp: LookLamp['lamp'],
  lumens: number,
  range: number,
  colour: LinearColour = [1, 0.61, 0.24],
): LookLamp {
  return {
    id: '',
    position3D,
    lamp,
    range,
    colour,
    power: lampPower(lumens),
    axis3D: origin,
    cone: { inner: 0, outer: 0 },
    shadow: false,
    reserved: [0, 0],
  }
}

function localLamp(light: Exclude<Light, { type: 'sun' }>): LookLamp {
  const { id, position3D, lamp, lumens, range, shadow, flicker } = light
  return {
    ...lantern(position3D, lamp ?? 'none', lumens, range, lightColour(light, 'modern')),
    id,
    shadow: !!shadow,
    ...(light.type === 'spot' && {
      axis3D: normalize3D(light.direction3D),
      cone: light.cone,
      ...(light.cookie && { cookie: light.cookie }),
      ...(light.profile && { profile: light.profile }),
    }),
    ...(flicker && { flicker: { ...flicker, seed: flicker.seed ?? 0 } }),
  }
}

function rank(lamps: readonly LookLamp[], focus: Vector3D) {
  return lamps
    .map((lamp) => {
      const delta = subtract3D(lamp.position3D, focus)
      return { lamp, distance: dot(delta, delta) }
    })
    .toSorted((a, b) => a.distance - b.distance || (a.lamp.id < b.lamp.id ? -1 : a.lamp.id > b.lamp.id ? 1 : 0))
}

function flickering(lamp: LookLamp, time: number, still: boolean) {
  const { flicker, power } = lamp
  if (!flicker || still) return lamp
  const phase = time * flicker.speed * 2 * Math.PI + flicker.seed
  const gain = Math.max(0, 1 + flicker.amount * sine(phase))
  return { ...lamp, power: { retro: power.retro * gain, physical: power.physical * gain } }
}

type Frame = { lighting: keyof typeof lampCapacity; limit: number; focus: Vector3D; time: number; lessMotion: boolean }

export function lookLamps(
  lights: readonly Light[],
  cardLamps: readonly LookLamp[],
  frame: Frame,
  owned: readonly LookLamp[] = [],
): { lamps: LookLamp[]; lowered?: LoweredPass } {
  const { lighting, limit, focus, time, lessMotion } = frame
  const local = [...owned]
  for (const light of lights)
    if (light.type !== 'sun' && (light.type !== 'area' || lighting === 'retro')) local.push(localLamp(light))
  // Negative strip indices mark the stage's already ranked prefix. Ordinary card lamps still rank by distance.
  const cards =
    cardLamps[0] && cardLamps[0].reserved[0] < 0 ? cardLamps.map((lamp) => ({ lamp })) : rank(cardLamps, focus)
  const ranked = [...rank(local, focus), ...cards]
  const capacity = lampCapacity[lighting]
  const lamps = ranked.slice(0, Math.min(limit, capacity)).map(({ lamp }) => flickering(lamp, time, lessMotion))
  if (lamps.length === ranked.length) return { lamps }
  const reason = capacity < limit ? lampCutReasons.capacity : lampCutReasons.level
  return { lamps, lowered: { pass: 'lights', from: ranked.length, to: lamps.length, reason } }
}

export function shadowCount(lamps: readonly LookLamp[] = [], limit = 0) {
  if (!limit) return 0
  return Math.min(limit, lamps.filter((lamp) => lamp.shadow).length)
}

const kinds = { none: 0, exterior: 1, interior: 2 }
export function packLamps(
  lamps: readonly LookLamp[],
  rows: Float32Array,
  scale: (lamp: LookLamp) => number,
  shadows: readonly LookLamp[] = [],
) {
  for (const [index, lamp] of lamps.entries()) {
    const { position3D, range, colour, axis3D, cone, reserved } = lamp
    const magnitude = 2 + cone.inner
    const start = index * lampRows * floatsPerRow
    rows.set([position3D.x, position3D.y, position3D.z, range, ...colour, scale(lamp)], start)
    rows.set([axis3D.x * magnitude, axis3D.y * magnitude, axis3D.z * magnitude, cone.outer], start + 2 * floatsPerRow)
    rows.set([shadows.indexOf(lamp) + 1, kinds[lamp.lamp], ...reserved], start + 3 * floatsPerRow)
  }
}

export function lampFrame(lighting: Frame['lighting']) {
  return {
    focus: origin,
    capacity: lampCapacity[lighting],
    owned: 0,
    lowered: [] as LoweredPass[],
    select(
      lights: readonly Light[],
      cards: readonly LookLamp[],
      owned: readonly LookLamp[] = [],
      limit: number = lampCapacity[lighting],
      time = 0,
      lessMotion = false,
    ) {
      const result = lookLamps(lights, cards, { lighting, limit, focus: this.focus, time, lessMotion }, owned)
      this.lowered = result.lowered ? [result.lowered] : []
      if (lighting === 'retro' && lights.some((light) => light.type === 'area'))
        this.lowered.push({ pass: 'areaLights', from: 'area', to: 'point', reason: 'area lowered' })
      return result.lamps
    },
  }
}
