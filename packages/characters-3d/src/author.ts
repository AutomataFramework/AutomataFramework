import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { automataBase3D } from '@automataframework/base-3d'
import type { Base3D } from './features/appearance-schema/controls.ts'
import type { Appearance3D } from './features/appearance-schema/schema.ts'
import { sculptBody3D } from './features/body-shape/body.ts'

export { type Base3D, controlLimits3D } from './features/appearance-schema/controls.ts'
export { type Appearance3D, defaultAppearance3D } from './features/appearance-schema/schema.ts'
export {
  appearance3D,
  appearanceKinds3D,
  appearanceSchema3D,
  nearestPalette3D,
  palette3D,
  validateAppearance3D,
} from './features/palette/palette.ts'
export { commands3D } from './features/commands/commands.ts'
export { shapeFace3D } from './features/face-shape/face.ts'

const published = {
  'automata-boy': 'cb67eaf6f804a486c29411c3613bfaf060ab6545e9de5151b6f22418d19d63ce',
  'automata-girl': 'e850e7eef8dd551e00263f6cfbb83b8add8c65743da6486f2a2f2d323ea5524a',
}

export function shapeBody3D(base: Base3D, body: Appearance3D['body']) {
  const entry = automataBase3D.find(({ id }) => id === base)
  if (!entry) throw new Error('Choose automata-boy or automata-girl.')
  const file = entry.asset.path
  const bytes = readFileSync(new URL(import.meta.resolve('@automataframework/base-3d/' + file)))
  if (createHash('sha256').update(bytes).digest('hex') !== published[base])
    throw new Error(file + ' does not match the published base figure.')
  return sculptBody3D(base, body, file, bytes)
}
export { fitGarment3D } from './features/garment-fit/garment-fit.ts'
export { bindCloth3D } from './features/cloth-bind/cloth-bind.ts'
export { garmentColour3D } from './features/garment-pattern/garment-pattern.ts'
export { buildHair3D } from './features/hair-build/hair-build.ts'
export { buildAtlas3D } from './features/atlas/atlas.ts'
