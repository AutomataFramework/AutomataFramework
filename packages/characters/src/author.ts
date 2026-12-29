export { loudnessMarkers } from './motion/mouth.ts'
export type { FigureFiles } from './recipe-files/files.ts'
export { type Base, controlLimits } from './recipe/controls.ts'
export { type Appearance, type AppearanceFile, defaultAppearance, outfit, hair } from './recipe/schema.ts'
export {
  appearance,
  appearanceKinds,
  appearanceKindsFor,
  appearanceSchema,
  nearestPalette,
  palette3D,
  validateAppearance,
} from './recipe-files/palette.ts'
export { commands, checkAuthored } from './authoring/commands.ts'
export { shapeFace } from './body/face.ts'

export {
  authorFigure,
  authorRecord,
  shapeBody,
  type AuthorRecord,
  type AuthoredFigure,
  type PreparedFigure,
} from './authoring/author.ts'
export { bodyColliders } from './garment-support/colliders.ts'
export { fitGarment } from './garment-cut/garment-fit.ts'
export { bindCloth } from './cloth/cloth-bind.ts'
export { garmentColour } from './garment-detail/garment-pattern.ts'
export { buildHair } from './hair/hair-build.ts'
export { buildAtlas } from './texture-atlas/atlas.ts'
export { buildOutfit } from './outfit/outfit.ts'
export { stitchGarment } from './garment-cut/seams.ts'
export { drapeGarment } from './garment-drape/drape.ts'
export {
  baseFigureTemplate,
  defaultTemplate,
  type BaseFigureTemplate,
  type FaceLandmarks,
  type SkinPaintProfile,
} from './recipe/template.ts'
export type { BoneMap, HumanBone } from '@automataframework/3d/scene'
export { validateTemplate, type TemplateReport } from './template-validation/validate.ts'
export { checkTemplates } from './template-validation/command.ts'
