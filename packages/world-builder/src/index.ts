export * from './pictures.ts'
export { loadPalette3D } from './picture-materials/palette-file.ts'
export { readWav } from './codecs/wav.ts'
export { decodeJpeg } from './codecs/decode.ts'
export { downscale, type Picture } from './pictures/picture.ts'
export { commands } from './commands/commands.ts'
export { inspectCompare } from './inspection/compare.ts'
export { sectorsKinds, sectors, sectorsSchema, type Sector, type Opening, type SectorsPlan } from './plan/schema.ts'
export { signedArea2D, crosses2D, intersects2D, type Point2D, type Polygon2D } from '@automataframework/3d/scene'
export {
  heightAt2D,
  contains2D,
  overlaps2D,
  triangulate2D,
  winding2D,
  type Triangle2D,
} from './plan/polygon-geometry.ts'
export { compileSectors, checkSectors, type CompiledSectors } from './plan-check/check.ts'
export { unwrapLightmaps } from './surfaces/pack.ts'
export { surfaceSpans, buildSurfaces } from './surfaces/spans.ts'
export { buildColliders } from './surfaces/build.ts'
export { navigationPath, type NavigationMeshFile } from './navigation/mesh.ts'
export { buildWorld } from './light-bake/world.ts'
export { lightOcclusion, type Occlusion } from './light/occlusion.ts'
export { skyAt } from './light/sky.ts'
export type { LightOptions } from './light/trace.ts'
export {
  bakeLight,
  keepBake,
  typescriptBaker,
  type LightBaker,
  type LightBakeJob,
  type LightBakeReport,
} from './light-bake/seam/baker.ts'
export { lightHash, type LightInput } from './light-bake/bake.ts'
export { buildEnvironment, checkBuiltEnvironment, isBuiltFresh } from './environment/build.ts'
export { expression } from './plan/expressions.ts'
export { primitive, shapes, type Primitive } from './kits/geometry.ts'
export { kitBuilder } from './kits/build.ts'
export { blueprint, type BlueprintFile } from '@automataframework/3d/scene'
export { blueprintSchema, type Blueprint, type BlueprintNode } from './kits/schema.ts'
export { compileBlueprint } from './kits/compile.ts'
export { prepareAsset } from './asset-intake/prepare.ts'
export { checkAssets } from './asset-intake/picture-source.ts'
export { checkModels } from './asset-intake/source.ts'
export { prepareSound } from './asset-intake/prepare-sound.ts'
export { materials, sampleMaterial } from './picture-materials/sample.ts'
export { measureSpan } from './anatomy/span.ts'
export { packAnatomy, kitLibrary } from './anatomy/kits/pack.ts'
export { decalSpans } from './plan-compile/decals.ts'
export { validatePlacements } from './asset-place/place.ts'
export { readModel, humanJoints } from '@automataframework/3d/scene'
