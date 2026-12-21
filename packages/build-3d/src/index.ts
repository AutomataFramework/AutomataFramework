export * from './features/picture-palette/palette.ts'
export { decodeJpeg } from './features/jpeg/decode.ts'
export { downscale, type Picture } from './features/pictures/picture.ts'
export { dilateGutter, uvCoverage } from './features/pictures/gutter.ts'
export { writePng } from './features/pictures/png.ts'
export { commands3D } from './features/commands/commands.ts'
export type { Inspection3D } from './features/inspect/capture.ts'
export { inspectCompare } from './features/inspect/compare.ts'
export {
  sectorsKinds3D,
  sectors3D,
  sectorsSchema3D,
  type Sector3D,
  type Opening3D,
  type SectorsPlan3D,
} from './features/plan-schema/schema.ts'
export { signedArea2D, crosses2D, intersects2D, type Point2D, type Polygon2D } from './features/plan-schema/loops.ts'
export {
  heightAt2D,
  contains2D,
  overlaps2D,
  triangulate2D,
  winding2D,
  type Triangle2D,
} from './features/plan-geometry/geometry.ts'
export { compileSectors3D, checkSectors3D, type CompiledSectors3D } from './features/plan-check/check.ts'
export { unwrapLightmaps3D } from './features/lightmap-unwrap/pack.ts'
export { surfaceSpans3D, buildSurfaces3D } from './features/surfaces/spans.ts'
export { buildColliders3D } from './features/colliders/build.ts'
export { buildWorld3D } from './features/nav/world.ts'
export { lightOcclusion3D, type Occlusion3D } from './features/light-occlusion/index.ts'
export { skyAt3D } from './features/light-sky/sky.ts'
export type { LightOptions3D } from './features/light-trace/trace.ts'
export { bakeLight3D, lightHash3D, type LightInput3D } from './features/light-probes/bake.ts'
export {
  buildEnvironment3D,
  checkBuiltEnvironment3D,
  isBuiltFresh3D,
  coarseBakeProfile3D,
} from './features/build/build.ts'
export { expression3D } from './features/expressions/read.ts'
export { primitive3D, shapes3D, type Primitive3D } from './features/kit-primitives/geometry.ts'
export { kitBuilder3D } from './features/kit-builder/build.ts'
export { blueprintSchema3D, type Blueprint3D, type BlueprintNode3D } from './features/blueprint-schema/schema.ts'
export { compileBlueprint3D } from './features/blueprint-compile/compile.ts'
export { prepareAsset3D } from './features/asset-door/prepare.ts'
export { checkAssets3D } from './features/asset-door/picture-source.ts'
export { checkModels3D } from './features/asset-source/source.ts'
export { prepareSound3D } from './features/asset-door/prepare-sound.ts'
export { materials3D, sampleMaterial3D } from './features/materials/sample.ts'
export { measureSpan3D } from './features/anatomy-snap/span.ts'
export { packAnatomy3D, kitLibrary3D } from './features/anatomy-pack/pack.ts'
export { auditAnatomy3D } from './features/anatomy-audit/audit.ts'
export { decalSpans3D } from './features/plan-decals/decals.ts'
export { validatePlacements3D } from './features/asset-place/place.ts'
