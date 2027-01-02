import type { BuiltMesh, BuiltScene, LightField, LookSettings, TextureSource } from './index.ts'
import type { Vector3D } from '@automataframework/core'
import type { ContactPool, PointLight, RetroSettings, Sun } from './look-engine/grid/settings.ts'
import type { PhysicalMaterial } from './look-engine/surface/names.ts'
import type { Water } from './water/pond.ts'
import type { ExposureArea } from './look-engine/quality/meter.ts'
import { modern } from './look-engine/presets/presets.ts'
import { definePreset, type LookDefinition, type ViewControls } from './look-definition/definition.ts'
export { extendLook, type LookExtension } from './look-definition/definition.ts'
export { modern, vintage, vintageLowPixel, vintageHighPixel } from './look-engine/presets/presets.ts'
export { lookFeatures, type LookFeatures } from './look-engine/features/features.ts'
export { nativeGrid, pixelFilter, pixelSettings } from './pixel-grid/filter.ts'
export { physicalMaterial, surfaceData, contactPool } from './look-engine/surface/settings.ts'
export { lightmap, regionLightmaps } from './look-engine/baked-light/atlas.ts'
export { irradianceVolume, windowedIrradiance } from './look-engine/baked-light/field.ts'
export { graphOutline } from './look-engine/quality/graph.ts'
export { tierFor, tierBudgets } from './look-engine/quality/table.ts'
export { dynamicResolution, resolutionFeedback } from './look-engine/quality/scale.ts'
export { gpuTiming } from './look-engine/quality/timing.ts'
export { ev100, referenceEV } from './look-engine/quality/meter.ts'
export type { Film } from './look-engine/surface/grade.ts'
export type { HeightFog } from './physical/vertices/fog.ts'
export type { PhysicalMaterial, PointLight, Sun, ContactPool, Water, ExposureArea }

/** Configures scene resources, lighting and timing for a look. */
export type LookOptions = {
  scene?: BuiltScene
  ready?(controls: LookControls): void
  sun?: Sun
  lamps?: readonly PointLight[]
  contactPools?: readonly ContactPool[]
  lightField?: LightField
  lightmap?: TextureSource
  bakedMeshes?: ReadonlyMap<BuiltMesh, TextureSource> | undefined
  bindProbes?: (root: Vector3D, data: Float32Array) => void
  textures?: Readonly<Record<string, TextureSource>>
  materials?: Readonly<Record<string, Partial<PhysicalMaterial>>>
  palette?: Readonly<Record<string, TextureSource>>
  modelTextures?: Readonly<Record<number, TextureSource>>
  water?: Water | undefined
  lightAreas?: ExposureArea[]
  film?: { time?: number; manualEV100?: number }
  time?: () => number
  opacity?: (owner: number) => number
  doors?: NonNullable<RetroSettings['doors']>
  /** Switch individual precipitation effects off without replacing the atmosphere. */
  weatherLayers?: import('./look/weather/layers.ts').WeatherLayers
  sectors?: NonNullable<RetroSettings['sectors']>
  splatLod?: RetroSettings['splatLod']
  adaptive?: boolean
  timing?: (milliseconds: number) => void
  touch?: boolean
  ultra?: boolean
  fallback?: () => void
  log?: (step: string) => void
}

/** Controls the open view. Film and physical rendering accept frame time samples. */
export type LookControls = ViewControls & {
  update(changes: LookOptions): Promise<void>
  frameTime: (milliseconds: number) => void
}

function physicalSun({ direction3D, colour, strength, lux, ...settings }: Sun) {
  return { ...settings, direction: direction3D, linearColour: colour, lux: lux ?? strength * 100000 }
}

function physicalOptions({ lamps, time, sun, ...options }: LookOptions) {
  return {
    ...options,
    ...(lamps && { points: lamps }),
    ...(time && { now: time }),
    ...(sun && { sun: physicalSun(sun) }),
  }
}

function retroOptions({ lamps, ...options }: LookOptions) {
  return { ...options, ...(lamps && { pointLights: lamps }) }
}

/**
 * Creates a look from a built-in or custom preset.
 * @param preset - Initial appearance and lighting model.
 * @param options - Scene resources and live controls.
 * @example `createLook(vintage)`
 */
export function createLook(preset: LookSettings = modern, options: LookOptions = {}): LookDefinition {
  const { scene, ready, ...settings } = options
  const lightings = ['retro', 'physical', 'painted'] as const
  return definePreset(preset, scene, lightings, async (view, built, owner) => {
    const { lookState } = await import('./look-engine/state/state.ts')
    const { lookNodes: build } = await import('./look-engine/graph/graph.ts')
    const physical = preset.lighting === 'physical'
    const { openPixelFilter } = await import('./pixel-grid/filter.ts')
    const shared = { owner, built, build, filter: await openPixelFilter() }
    const screen = async () => ({
      ...shared,
      retro: retroOptions(settings),
      stages: await import('./look-engine/retro/nodes.ts'),
    })
    const studio = async () => ({
      ...shared,
      physical: physicalOptions(settings),
      stages: await import('./look-engine/physical/nodes.ts'),
    })
    const alternate = physical ? screen : studio
    const state = lookState({ ...(await (physical ? studio() : screen())), alternate })
    ready?.({
      ...view,
      update: (changes) =>
        state.update(
          state.single
            ? { physical: physicalOptions(changes), retro: retroOptions(changes) }
            : physical
              ? { physical: physicalOptions(changes) }
              : { retro: retroOptions(changes) },
        ),
      frameTime: (milliseconds) => {
        state.frameTime?.(milliseconds)
      },
    })
    return state
  })
}
