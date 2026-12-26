export * from './picture-materials/palette.ts'
export { decodeJpeg } from './codecs/decode.ts'
export { downscale, type Picture } from './pictures/picture.ts'
export { dilateGutter, uvCoverage } from './pictures/gutter.ts'
export { writePng } from './pictures/png.ts'
export { commands3D } from './commands/commands.ts'
export type { Inspection3D } from './inspection/capture.ts'
export { inspectCompare } from './inspection/compare.ts'
export {
  sectorsKinds3D,
  sectors3D,
  sectorsSchema3D,
  type Sector3D,
  type Opening3D,
  type SectorsPlan3D,
} from './plan/schema.ts'
export { signedArea2D, crosses2D, intersects2D, type Point2D, type Polygon2D } from '@automataframework/3d/scene'
export {
  heightAt2D,
  contains2D,
  overlaps2D,
  triangulate2D,
  winding2D,
  type Triangle2D,
} from './plan/polygon-geometry.ts'
export { compileSectors3D, checkSectors3D, type CompiledSectors3D } from './plan-compile/check.ts'
export { unwrapLightmaps3D } from './surfaces/pack.ts'
export { surfaceSpans3D, buildSurfaces3D } from './surfaces/spans.ts'
export { buildColliders3D } from './surfaces/build.ts'
export { navigationPath3D, type NavigationMeshFile3D } from './navigation/mesh.ts'
export { buildWorld3D } from './light-bake/world.ts'
export { lightOcclusion3D, type Occlusion3D } from './light/occlusion.ts'
export { skyAt3D } from './light/sky.ts'
export type { LightOptions3D } from './light/trace.ts'
export { bakeLight3D, lightHash3D, type LightInput3D } from './light-bake/bake.ts'
export {
  buildEnvironment3D,
  checkBuiltEnvironment3D,
  isBuiltFresh3D,
  coarseBakeProfile3D,
} from './environment/build.ts'
export { expression3D } from './plan/expressions.ts'
export { primitive3D, shapes3D, type Primitive3D } from './kits/geometry.ts'
export { kitBuilder3D } from './kits/build.ts'
export { blueprint3D, type BlueprintFile3D } from '@automataframework/3d/scene'
export { blueprintSchema3D, type Blueprint3D, type BlueprintNode3D } from './kits/schema.ts'
export { compileBlueprint3D } from './kits/compile.ts'
export { figureTriangles as figureTriangleLimit3D } from './asset-shape/budget.ts'
export { prepareAsset3D } from './asset-intake/prepare.ts'
export { checkAssets3D } from './asset-intake/picture-source.ts'
export { checkModels3D } from './asset-intake/source.ts'
export { prepareSound3D } from './asset-intake/prepare-sound.ts'
export { materials3D, sampleMaterial3D } from './picture-materials/sample.ts'
export { measureSpan3D } from './anatomy/span.ts'
export { packAnatomy3D, kitLibrary3D } from './anatomy/kits/pack.ts'
export { auditAnatomy3D } from './anatomy/audit.ts'
export { decalSpans3D } from './plan-compile/decals.ts'
export { validatePlacements3D } from './asset-place/place.ts'
export { readModel3D, humanJoints3D } from '@automataframework/3d/scene'
