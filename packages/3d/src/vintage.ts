export { lantern } from './light/lamps.ts'
import { lookPresets } from './look/appearance-settings.ts'
export {
  nativeGrid,
  vintageDefaults,
  type VintageSettings,
  type ClothBinding,
  type ContactPool,
  type Sun,
  type PointLight,
} from './vintage/settings/settings.ts'
export { surfaceMaterials as vintageMaterials, surfaceMaterial as vintageMaterial } from './materials/stock.ts'
import { defineLook3D, type LookDefinition } from './look-definition/definition.ts'
import type { BuiltScene } from './scene.ts'
import type { adapter3D } from './vintage/settings/adapter.ts'
type Options = NonNullable<Parameters<typeof adapter3D>[0]>
/** Exposes controls for vintage rendering. */
export type VintageControls = { update(changes: Options): void }
/** Create the vintage 3D look with its own materials and lighting.
 * @param options - Rendering settings, optional built scene and callback for live controls.
 * @example `vintageLook()`
 */
export function vintageLook(
  options: Options & { scene?: BuiltScene; ready?(controls: VintageControls): void } = {},
): LookDefinition {
  const { scene, ready, ...settings } = options
  return defineLook3D('vintage', lookPresets.vintage, scene, async (_, built) => {
    const { adapter3D } = await import('./vintage/settings/adapter.ts')
    const { vintageNodes, sources } = await import('./vintage/look/nodes.ts')
    const { vintageSceneFiles } = await import('./look/stock.ts')
    let sceneFiles = built
    const state = adapter3D(settings)
    ready?.({ update: state.update })
    return {
      ...state,
      sources,
      async prepare(current, read) {
        sceneFiles = await vintageSceneFiles(current, read, settings.textures)
      },
      nodes: (owner, _tier, passes, orthographic) =>
        vintageNodes(owner, state.settings, sceneFiles, passes, orthographic),
      environment: (lightField) => state.update({ lightField }),
    }
  })
}
export { vintageBox } from './vintage/look/box.ts'
import type { vintageInspection as inspection } from './vintage/look/inspect.ts'
/**
 * Loads the vintage inspection renderer.
 * @param options - Arguments forwarded to the inspection setup.
 */
export async function vintageInspection<State>(...options: Parameters<typeof inspection<State>>) {
  const { vintageInspection: inspect } = await import('./vintage/look/inspect.ts')
  return inspect(...options)
}
