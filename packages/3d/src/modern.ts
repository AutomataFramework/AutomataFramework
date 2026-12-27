export { lantern } from './light/lamps.ts'
import { qualityPresets } from './appearance/passes.ts'
import { lookPresets } from './look/appearance-settings.ts'
export * from './modern/frame/graph.ts'
export * from './modern/tiers/table.ts'
export * from './modern/tiers/scale.ts'
export { gpuTiming } from './modern/tiers/timing.ts'
export {
  modernMaterials,
  modernMaterial,
  surfaceData,
  contactPool,
  type ModernSettings,
  type Material,
  type PointLight,
} from './modern/materials/settings.ts'
export { lightmap, corridorLightmap, regionLightmaps } from './modern/baked-light/atlas.ts'
export { irradianceVolume, windowedIrradiance } from './modern/baked-light/field.ts'
import { defineLook3D, type LookDefinition } from './look-definition/definition.ts'
import type { ModernLookOptions, modernState3D } from './modern/look/look.ts'
import type { BuiltScene } from './scene.ts'
export type { ModernLookOptions }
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
      const { modernState3D } = await import('./modern/look/look.ts')
      const state = modernState3D(settings)
      ready?.({ ...view, update: state.update, frameTime: state.frameTime })
      return { ...state, environment: (lightField) => state.update({ lightField }) }
    },
    (gpu, passes) => {
      if (gpu.api === 'webgpu') return { passes, lowered: [] }
      const fitted = { ...passes }
      const lowered = []
      for (const pass of Object.keys(qualityPresets.low) as (keyof typeof passes)[]) {
        if (pass === 'outlineSeams' || pass === 'bloomKeys') continue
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
export * from './modern/look/sphere.ts'
export { calibrationBox } from './modern/pbr/box.ts'
export { type Film } from './modern/post/grade.ts'
export { ev100, referenceEV } from './modern/post/meter.ts'
export type { Water } from './modern/water-low/pond.ts'
export type { HeightFog } from './modern/pbr/fog.ts'
export type { ExposureArea } from './modern/post/meter.ts'
export { basin } from './modern/post/basin.ts'
