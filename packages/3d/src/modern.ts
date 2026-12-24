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
import { defineLook3D, type LookDefinition3D } from './module/adapter.ts'
import type { ModernLookOptions3D, modernPipeline3D } from './modern/look/look.ts'
import type { BuiltScene3D } from './scene.ts'
export type { ModernLookOptions3D }
export type ModernControls3D = Pick<
  ReturnType<typeof modernPipeline3D>,
  'update' | 'bytes' | 'frameTime' | 'targets' | 'resize' | 'close'
>
export function modernLook3D(
  options: ModernLookOptions3D & { scene?: BuiltScene3D; ready?(controls: ModernControls3D): void } = {},
): LookDefinition3D {
  const { scene, ready, ...settings } = options
  return defineLook3D('modern', {
    ...(scene && { scene }),
    async open() {
      const { modernPipeline3D } = await import('./modern/look/look.ts')
      const pipeline = modernPipeline3D(settings)
      const { update, bytes, frameTime, targets, resize, close } = pipeline
      ready?.({ update, bytes, frameTime, targets, resize, close })
      return { ...pipeline, environment: (lightField) => pipeline.update({ lightField }) }
    },
  })
}
export * from './modern/look/sphere.ts'
export { calibrationBox3D } from './modern/pbr/box.ts'
export { moods3D, type Film3D } from './modern/post/grade.ts'
export { lightingMoods3D } from './modern/post/moods.ts'
export { ev1003D, referenceEV3D } from './modern/post/meter.ts'
export type { Water3D } from './modern/water-low/pond.ts'
export type { HeightFog3D } from './modern/pbr/fog.ts'
export type { ExposureArea3D } from './modern/post/meter.ts'
export { basin3D } from './modern/post/basin.ts'
export { moodSun3D } from './modern/sky/sky.ts'
export { filters3D, type Grade3D } from './scene.ts'
