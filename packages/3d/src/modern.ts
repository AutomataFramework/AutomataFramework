import { laterDefaults, fitLater } from './appearance/later/passes.ts'
import { qualityPresets } from './appearance/passes.ts'
import { lookPresets } from './look/appearance-settings.ts'
export { renderGraph } from './film/outline/graph.ts'
import { filmTier, filmTiers } from './film/tiers/table.ts'
export * from './film/tiers/scale.ts'
export { gpuTiming } from './film/tiers/timing.ts'
import { physicalMaterial, type Material, type PointLight } from './physical/materials/settings.ts'
export { surfaceData, contactPool, type Material, type PointLight } from './physical/materials/settings.ts'
export { lightmap, regionLightmaps } from './physical/baked-light/atlas.ts'
export { irradianceVolume, windowedIrradiance } from './physical/baked-light/field.ts'
import { defineLook3D, type LookDefinition } from './look-definition/definition.ts'
import type { physicalState3D as modernState3D } from './look-engine/physical/look.ts'
import type { BuiltScene } from './scene.ts'
import type { Vector3D } from '@automataframework/core'
import type { SplatLod3D } from './figure-draw/render/shared.ts'
import type { FrameEffects3D } from './film/post/frame.ts'
import type { BuiltMesh, ContactPool, LightField, TextureSource, LookSettings } from './index.ts'

// Keep the published declarations stable until these entries retire in U1e.
/** Combines materials and lighting options for modern rendering. */
export type ModernSettings = FrameEffects3D &
  Partial<Pick<LookSettings, 'textureFilter' | 'gridLines' | 'passes'>> & {
    resolutionScale?: number | 'dynamic'
    shadowCascades?: number | 'tier'
    contactPools?: readonly ContactPool[]
    splatSky?: number
    modelTextures?: Readonly<Record<number, TextureSource>>
    points?: PointLight[]
    bindProbes?: (root: Vector3D, data: Float32Array) => void
    /** Feed measured rendering times back into resolution. Omit for manual frameTime samples. */
    adaptive?: boolean
    now?: () => number
    timing?: (milliseconds: number) => void
    touch?: boolean
    ultra?: boolean
    fallback?: () => void
    log?: (step: string) => void
    lightField?: LightField
    lightmap?: TextureSource
    bakedMeshes?: ReadonlyMap<BuiltMesh, TextureSource> | undefined
    materials?: Record<string, Partial<Material>>
    splatLod: SplatLod3D
  }
/** Configures the modern lighting and display pipeline. */
export type ModernLookOptions = Partial<
  Omit<
    ModernSettings,
    'resolutionScale' | 'shadowCascades' | 'textureFilter' | 'film' | 'passes' | 'gridLines' | 'splatSky'
  >
> & {
  film?: Pick<NonNullable<ModernSettings['film']>, 'time' | 'manualEV100'>
  palette?: Readonly<Record<string, TextureSource>>
}
/** Names a modern rendering quality tier. */
export type ModernTier = 'low' | 'medium' | 'high' | 'ultra'
/** Lists the quality settings for modern rendering tiers. */
export const modernTiers = filmTiers
/**
 * Chooses a modern tier for the requested quality and backend.
 * @param quality - Requested quality.
 * @param webgpu - Whether WebGPU is available.
 */
export function modernTier(quality: 1 | 2 | 3, webgpu: boolean) {
  return filmTier(quality, webgpu)
}
/**
 * Resolves a mesh's physical material from scene settings.
 * @param mesh - Mesh to shade.
 * @param settings - Material definitions and overrides.
 */
export function modernMaterial(mesh: BuiltMesh, settings: ModernSettings) {
  return physicalMaterial(mesh, settings)
}

/** Exposes controls for modern rendering. */
export type ModernControls = import('./look-definition/definition.ts').ViewControls &
  Pick<ReturnType<typeof modernState3D>, 'update' | 'frameTime'>
/** Create the modern 3D look with physical lighting.
 * @param options - Rendering settings, optional built scene and callback for live controls.
 * @example `modernLook()`
 */
export function modernLook(
  options: ModernLookOptions & { scene?: BuiltScene; ready?(controls: ModernControls): void } = {},
): LookDefinition {
  const { scene, ready, ...settings } = options
  return defineLook3D(
    'modern',
    lookPresets.modern,
    scene,
    async (view) => {
      const { physicalState3D } = await import('./look-engine/physical/look.ts')
      const state = physicalState3D(settings)
      ready?.({ ...view, update: state.update, frameTime: state.frameTime })
      return { ...state, environment: (lightField) => state.update({ lightField }) }
    },
    (gpu, passes) => {
      const result = fitLater(gpu, passes)
      if (gpu.api === 'webgpu') return result
      const { passes: fitted } = result
      const lowered: import('./look/adapter.ts').LoweredPass[] = [...result.lowered]
      for (const pass of Object.keys(qualityPresets.low) as (keyof typeof passes)[]) {
        if (Object.hasOwn(laterDefaults, pass)) continue
        if (pass === 'outlineSeams' || pass === 'bloomKeys') continue
        if (pass === 'lineDistance' || pass === 'lineScale') continue
        if (pass === 'pixelRatio' || pass === 'resolutionScale' || pass === 'minimumScale') continue
        const from = passes[pass],
          to = qualityPresets.low[pass]
        if (from === to) continue
        Object.assign(fitted, { [pass]: to })
        lowered.push({ pass, from, to, reason: 'A4 limits physical lighting on WebGL2 to the low preset.' })
      }
      return { passes: fitted, lowered }
    },
  )
}
export { type Film } from './film/post/grade.ts'
export { ev100, referenceEV } from './film/post/meter.ts'
export type { Water } from './water/pond.ts'
export type { HeightFog } from './physical/vertices/fog.ts'
export type { ExposureArea } from './film/post/meter.ts'
