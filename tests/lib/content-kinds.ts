// Every kind of content file in the framework, with all the components that a scene may use.
import { type ContentKind, coreKinds, testStateKind, kindsOf } from '@automataframework/core'
import { appearanceKinds3D } from '../../packages/characters-3d/src/author.ts'
import { sectorsKinds3D } from '../../packages/build-3d/src/plan/schema.ts'
import {
  cameraComponents3D,
  camerasKind3D,
  effectComponents3D,
  effectKinds3D,
  figureKinds3D,
  prefabKind3D,
  sceneKind3D,
  sceneKinds3D,
} from '../../packages/3d/src/scene.ts'
import { catalog } from '../../packages/extensions/src/entries/catalog.ts'
import {
  physicsComponents2D,
  physicsComponents3D,
  physicsKinds2D,
  physicsKinds3D,
} from '../../packages/physics/src/kinds.ts'
import { sceneKind2D, cameras2D, path2D, tilemap2D } from '../../packages/2d/src/index.ts'
import { extensionKind } from '../../packages/tools/src/extensions/manifest.ts'
import { assetSettings } from '../../packages/tools/src/lib/asset-settings.ts'
import { exportKind } from '../../packages/tools/src/lib/export-settings.ts'
import { shellKindsWith } from '../../packages/shell/src/kinds.ts'
import { worldComponents3D, worldKinds3D } from '../../packages/worlds/src/index.ts'

export { figureKinds3D }
export { audioBusLayout } from '@automataframework/core'
export const animationKinds = [coreKinds.animation2D, figureKinds3D.animation3D] as const
export { directorKind, missionKind, musicKind } from '../../packages/extensions/src/entries/director.ts'
export { scheduleKind } from '../../packages/extensions/src/entries/brains.ts'
export { sequenceKind } from '../../packages/extensions/src/entries/sequences.ts'

const components = { ...physicsComponents3D, ...effectComponents3D, ...worldComponents3D, ...cameraComponents3D }
export const contentKinds: Record<string, ContentKind['schema'] | ContentKind> = {
  ...coreKinds,
  testState: testStateKind,
  export: exportKind,
  extension: extensionKind,
  assetSettings,
  ...shellKindsWith(catalog),
  ...kindsOf(catalog),
  ...effectKinds3D,
  ...figureKinds3D,
  ...sceneKinds3D,
  prefab3D: prefabKind3D({ components }),
  scene3D: sceneKind3D({ components }),
  cameras3D: camerasKind3D,
  ...physicsKinds2D,
  ...physicsKinds3D,
  ...worldKinds3D,
  ...sectorsKinds3D,
  ...appearanceKinds3D,
  scene2D: sceneKind2D({ components: physicsComponents2D }),
  cameras2D,
  tilemap2D,
  path2D,
}
