import { laterDefaults, fitLater } from './appearance/later/passes.ts'
import { qualityPresets } from './appearance/passes.ts'
import { lookPresets } from './look/appearance-settings.ts'
export { renderGraph, type FilmTier as ModernTier } from './film/outline/graph.ts'
export { filmTier as modernTier, filmTiers as modernTiers } from './film/tiers/table.ts'
export * from './film/tiers/scale.ts'
export { gpuTiming } from './film/tiers/timing.ts'
export {
  physicalMaterial as modernMaterial,
  surfaceData,
  contactPool,
  type PhysicalSettings as ModernSettings,
  type Material,
  type PointLight,
} from './physical/materials/settings.ts'
export { lightmap, regionLightmaps } from './physical/baked-light/atlas.ts'
export { irradianceVolume, windowedIrradiance } from './physical/baked-light/field.ts'
import { defineLook3D, type LookDefinition } from './look-definition/definition.ts'
import type { PhysicalLookOptions, physicalState3D } from './look-engine/physical/look.ts'
import type { BuiltScene } from './scene.ts'
export type { PhysicalLookOptions as ModernLookOptions }
/** Exposes controls for modern rendering. */
export type ModernControls = import('./look-definition/definition.ts').ViewControls &
  Pick<ReturnType<typeof physicalState3D>, 'update' | 'frameTime'>
/** Create the modern 3D look with physical lighting.
 * @param options - Rendering settings, optional built scene and callback for live controls.
 * @example `modernLook()`
 */
export function modernLook(
  options: PhysicalLookOptions & { scene?: BuiltScene; ready?(controls: ModernControls): void } = {},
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
