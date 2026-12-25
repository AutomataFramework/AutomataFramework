import { qualityPresets3D } from './appearance/passes.ts'
import { lookPresets3D } from './look/appearance-settings.ts'
export * from './modern/frame/graph.ts'
export * from './modern/tiers/table.ts'
export * from './modern/tiers/scale.ts'
export { gpuTiming3D } from './modern/tiers/timing.ts'
export {
  modernMaterials3D,
  modernMaterial3D,
  surfaceData3D,
  lantern3D,
  contactPool3D,
  type ModernSettings3D,
  type Material3D,
  type PointLight3D,
} from './modern/materials/settings.ts'
export { lightmap3D, corridorLightmap3D, regionLightmaps3D } from './modern/baked-light/atlas.ts'
export { irradianceVolume3D, windowedIrradiance3D } from './modern/baked-light/field.ts'
import { defineLook3D, type LookDefinition3D } from './look-definition/definition.ts'
import type { ModernLookOptions3D, modernState3D } from './modern/look/look.ts'
import type { BuiltScene3D } from './scene.ts'
export type { ModernLookOptions3D }
export type ModernControls3D = import('./look-definition/definition.ts').ViewControls &
  Pick<ReturnType<typeof modernState3D>, 'update' | 'frameTime'>
export function modernLook3D(
  options: ModernLookOptions3D & { scene?: BuiltScene3D; ready?(controls: ModernControls3D): void } = {},
): LookDefinition3D {
  const { scene, ready, ...settings } = options
  return defineLook3D(
    'modern',
    lookPresets3D.modern,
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
      for (const pass of Object.keys(qualityPresets3D.low) as (keyof typeof passes)[]) {
        if (pass === 'pixelRatio' || pass === 'resolutionScale' || pass === 'minimumScale') continue
        const from = passes[pass],
          to = qualityPresets3D.low[pass]
        if (from === to) continue
        Object.assign(fitted, { [pass]: to })
        lowered.push({ pass, from, to, reason: 'A4 limits physical lighting on WebGL2 to the low preset.' })
      }
      return { passes: fitted, lowered }
    },
  )
}
export * from './modern/look/sphere.ts'
export { calibrationBox3D } from './modern/pbr/box.ts'
export { type Film3D } from './modern/post/grade.ts'
export { ev1003D, referenceEV3D } from './modern/post/meter.ts'
export type { Water3D } from './modern/water-low/pond.ts'
export type { HeightFog3D } from './modern/pbr/fog.ts'
export type { ExposureArea3D } from './modern/post/meter.ts'
export { basin3D } from './modern/post/basin.ts'
