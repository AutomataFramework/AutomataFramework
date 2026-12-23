export {
  nativeGrid3D,
  vintageDefaults3D,
  type VintageSettings3D,
  type Atmosphere3D,
  type ClothBinding3D,
  type ContactPool3D,
  type Sun3D,
  type PointLight3D,
} from './vintage/settings/settings.ts'
export { vintageMaterials3D, vintageMaterial3D } from './vintage/materials/material.ts'
import { defineLook3D, type LookDefinition3D } from './module/adapter.ts'
import type { BuiltScene3D } from './scene.ts'
import type { vintagePipeline3D } from './vintage/look/look.ts'
type Options = NonNullable<Parameters<typeof vintagePipeline3D>[0]>
export type VintageControls3D = { update(changes: Options): void }
export function vintageLook3D(
  options: Options & { scene?: BuiltScene3D; ready?(controls: VintageControls3D): void } = {},
): LookDefinition3D {
  const { scene, ready, ...settings } = options
  return defineLook3D('vintage', {
    ...(scene && { scene }),
    async open() {
      const { vintagePipeline3D } = await import('./vintage/look/look.ts')
      const pipeline = vintagePipeline3D(settings)
      ready?.({ update: pipeline.update })
      return { ...pipeline, environment: (lightField) => pipeline.update({ lightField }) }
    },
  })
}
export { vintageBox3D } from './vintage/look/box.ts'
import type { vintageInspection3D as inspection } from './vintage/look/inspect.ts'
export async function vintageInspection3D<State>(...options: Parameters<typeof inspection<State>>) {
  const { vintageInspection3D: inspect } = await import('./vintage/look/inspect.ts')
  return inspect(...options)
}
