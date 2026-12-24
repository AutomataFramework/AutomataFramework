export { type Base3D, controlLimits3D } from './recipe/controls.ts'
export { type Appearance3D, type AppearanceFile3D, defaultAppearance3D, outfit3D, hair3D } from './recipe/schema.ts'
export {
  appearance3D,
  appearanceKinds3D,
  appearanceKindsFor3D,
  appearanceSchema3D,
  nearestPalette3D,
  palette3D,
  validateAppearance3D,
} from './recipe-files/palette.ts'
export { commands3D, checkAuthored3D } from './authoring/commands.ts'
export { shapeFace3D } from './body/face.ts'

export * from './authoring/author.ts'
export { fitGarment3D } from './garment-cut/garment-fit.ts'
export { bindCloth3D } from './cloth/cloth-bind.ts'
export { garmentColour3D } from './garment-detail/garment-pattern.ts'
export { buildHair3D } from './hair/hair-build.ts'
export { buildAtlas3D } from './texture-atlas/atlas.ts'
export { buildOutfit3D } from './outfit/outfit.ts'
export { stitchGarment3D } from './garment-cut/seams.ts'
export { drapeGarment3D } from './garment-drape/drape.ts'
