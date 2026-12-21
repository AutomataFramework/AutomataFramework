export { type Base3D, controlLimits3D } from './features/appearance-schema/controls.ts'
export { type Appearance3D, defaultAppearance3D } from './features/appearance-schema/schema.ts'
export {
  appearance3D,
  appearanceKinds3D,
  appearanceKindsFor3D,
  appearanceSchema3D,
  nearestPalette3D,
  palette3D,
  validateAppearance3D,
} from './features/palette/palette.ts'
export { commands3D, checkAuthored3D } from './features/commands/commands.ts'
export { shapeFace3D } from './features/face-shape/face.ts'

export * from './features/author/author.ts'
export { fitGarment3D } from './features/garment-fit/garment-fit.ts'
export { bindCloth3D } from './features/cloth-bind/cloth-bind.ts'
export { garmentColour3D } from './features/garment-pattern/garment-pattern.ts'
export { buildHair3D } from './features/hair-build/hair-build.ts'
export { buildAtlas3D } from './features/atlas/atlas.ts'
export { buildOutfit3D } from './features/outfit/outfit.ts'
export { stitchGarment3D } from './features/garment-seams/seams.ts'
export { drapeGarment3D } from './features/garment-drape/drape.ts'
