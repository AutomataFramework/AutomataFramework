import { lightColour, type Light } from '../../materials/light.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import type { RetroSettings, Sun } from './settings.ts'

export type Options = Partial<
  Omit<
    RetroSettings,
    | 'grade'
    | 'atmosphere'
    | 'edges'
    | 'figures'
    | 'outline'
    | 'textureFilter'
    | 'bloom'
    | 'lessMotion'
    | 'gridLines'
    | 'lightKey'
    | 'ditherFades'
  >
> & {
  palette?: RetroSettings['textures']
}

export function retroSun(light: Extract<Light, { type: 'sun' }>, lightKey: string): Sun {
  return {
    direction3D: light.direction3D,
    colour: lightColour(light, 'vintage'),
    strength: light.lux / 100000,
    sunKey: light.sunKey ?? lightKey,
    ...(light.shadowRadius !== undefined && { shadowRadius: light.shadowRadius }),
  }
}

export function viewGrid(base: RetroSettings, current: () => FrameLook3D, sun: () => Sun | undefined): RetroSettings {
  return Object.create(base, {
    sun: { get: sun },
    atmosphere: { get: () => current().air },
    grade: { get: () => current().grade },
    lightKey: { get: () => current().key },
  })
}

export function gridSettings(retro: Options, { air, key, grade, lessMotion, look, passes }: FrameLook3D) {
  return {
    atmosphere: air,
    lightKey: key,
    grade,
    lessMotion,
    sun: retro.sun ?? (air.sun && retroSun(air.sun, air.lightKey ?? '')),
    edges: look.edges,
    bloom: passes.bloom > 0,
    textureFilter: look.textureFilter,
    gridLines: look.gridLines ?? 0,
    ditherFades: look.ditherFades ?? false,
  }
}
