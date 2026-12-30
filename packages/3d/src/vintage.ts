import { fitLater } from './appearance/later/passes.ts'
import { openPixelFilter } from './vintage/pixel/filter.ts'
export { pixelFilter, pixelSettings } from './vintage/pixel/filter.ts'
export { vintageLowPixel, vintageHighPixel } from './vintage/pixel/presets.ts'
import { lookPresets } from './look/appearance-settings.ts'
export {
  nativeGrid,
  vintageDefaults,
  type VintageSettings,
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
  return defineLook3D(
    'vintage',
    lookPresets.vintage,
    scene,
    async (_, built) => {
      const { adapter3D } = await import('./vintage/settings/adapter.ts')
      const { vintageNodes, sources } = await import('./vintage/look/nodes.ts')
      const { stockSceneFiles } = await import('./look/stock.ts')
      const { stockPalette } = await import('./look/palette.ts')
      const filters = [await openPixelFilter()]
      let palette: ReturnType<typeof stockPalette>
      let sceneFiles = built
      const state = adapter3D(settings)
      ready?.({ update: state.update })
      return {
        ...state,
        sources,
        filters,
        async prepare(current, read, manifest) {
          if (manifest) {
            palette ??= stockPalette(manifest)
            if (palette) filters[1] = await palette
          }
          sceneFiles = await stockSceneFiles(current, read, settings.textures)
        },
        nodes: (owner, look, passes, orthographic) =>
          vintageNodes(
            owner,
            state.settings,
            sceneFiles,
            passes,
            orthographic,
            look.gridLines ?? lookPresets.vintage.gridLines,
            state.current,
            look.filters,
          ),
        secondaryNodes(owner, current, orthographic, active) {
          const frame = current()
          const view = active ? state.settings : state.forView(frame)
          return vintageNodes(owner, view, sceneFiles, frame.passes, orthographic, frame.look.gridLines, current)
        },
        environment: (lightField) => state.update({ lightField }),
      }
    },
    fitLater,
  )
}
