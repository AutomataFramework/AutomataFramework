import { lookPresets3D } from './look/appearance-settings.ts'
export {
  nativeGrid3D,
  vintageDefaults3D,
  type VintageSettings3D,
  type ClothBinding3D,
  type ContactPool3D,
  type Sun3D,
  type PointLight3D,
} from './vintage/settings/settings.ts'
export { vintageMaterials3D, vintageMaterial3D } from './vintage/materials/material.ts'
import { defineLook3D, type LookDefinition3D } from './look-definition/definition.ts'
import type { BuiltScene3D } from './scene.ts'
import type { adapter3D } from './vintage/settings/adapter.ts'
type Options = NonNullable<Parameters<typeof adapter3D>[0]>
export type VintageControls3D = { update(changes: Options): void }
export function vintageLook3D(
  options: Options & { scene?: BuiltScene3D; ready?(controls: VintageControls3D): void } = {},
): LookDefinition3D {
  const { scene, ready, ...settings } = options
  return defineLook3D('vintage', lookPresets3D.vintage, scene, async (_, built) => {
    const { adapter3D } = await import('./vintage/settings/adapter.ts')
    const { vintageNodes, sources } = await import('./vintage/look/nodes.ts')
    const state = adapter3D(settings)
    ready?.({ update: state.update })
    return {
      ...state,
      sources,
      nodes: (owner) => vintageNodes(owner, state.settings, built),
      environment: (lightField) => state.update({ lightField }),
    }
  })
}
export { vintageBox3D } from './vintage/look/box.ts'
import type { vintageInspection3D as inspection } from './vintage/look/inspect.ts'
export async function vintageInspection3D<State>(...options: Parameters<typeof inspection<State>>) {
  const { vintageInspection3D: inspect } = await import('./vintage/look/inspect.ts')
  return inspect(...options)
}
