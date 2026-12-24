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

export {
  authorFigure3D,
  authorRecord3D,
  shapeBody3D,
  type AuthorRecord3D,
  type AuthoredFigure3D,
  type PreparedFigure3D,
} from './authoring/author.ts'
export { fitGarment3D } from './garment-cut/garment-fit.ts'
export { bindCloth3D } from './cloth/cloth-bind.ts'
export { garmentColour3D } from './garment-detail/garment-pattern.ts'
export { buildHair3D } from './hair/hair-build.ts'
export { buildAtlas3D } from './texture-atlas/atlas.ts'
export { buildOutfit3D } from './outfit/outfit.ts'
export { stitchGarment3D } from './garment-cut/seams.ts'
export { drapeGarment3D } from './garment-drape/drape.ts'
export {
  baseFigureTemplate3D,
  defaultTemplate3D,
  type BaseFigureTemplate3D,
  type FaceLandmarks3D,
  type SkinPaintProfile3D,
} from './recipe/template.ts'
export type { BoneMap3D, HumanBone3D } from '@automataframework/3d/scene'
export { validateTemplate3D, type TemplateReport } from './template-validation/validate.ts'
export { checkTemplates3D } from './template-validation/command.ts'
