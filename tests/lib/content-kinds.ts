// Every kind of content file in the framework, with all the components that a scene may use.
import { type ContentKind, coreKinds, testStateKind, kindsOf } from '@automataframework/core'
import { appearanceKinds } from '../../packages/characters/src/author.ts'
import { sectorsKinds } from '../../packages/world-builder/src/plan/schema.ts'
import {
  cameraComponents,
  camerasKind,
  effectComponents,
  effectKinds,
  figureKinds,
  prefabKind,
  sceneKind3D,
  sceneKinds,
} from '../../packages/3d/src/scene.ts'
import { catalog } from '../../packages/extensions/src/entries/catalog.ts'
import {
  physicsComponents2D,
  physicsComponents3D,
  physicsKinds2D,
  physicsKinds3D,
} from '../../packages/physics/src/kinds.ts'
import { lightModule2D } from '../../packages/2d/src/light/index.ts'
import { sceneKind2D, cameras2D, path2D, tilemap2D } from '../../packages/2d/src/index.ts'
import { extensionKind } from '../../packages/tools/src/extensions/manifest.ts'
import { assetSettings } from '../../packages/tools/src/lib/asset-settings.ts'
import { exportKind } from '../../packages/tools/src/lib/export-settings.ts'
import { shellKindsWith } from '../../packages/shell/src/kinds.ts'
import { worldComponents, worldKinds } from '../../packages/worlds/src/index.ts'

export { figureKinds }
export { audioBusLayout } from '@automataframework/core'
export const animationKinds = [coreKinds.animation2D, figureKinds.animation3D] as const
export { directorKind, missionKind, musicKind } from '../../packages/extensions/src/entries/director.ts'
export { scheduleKind } from '../../packages/extensions/src/entries/brains.ts'
export { sequenceKind } from '../../packages/extensions/src/entries/sequences.ts'

const components = { ...physicsComponents3D, ...effectComponents, ...worldComponents, ...cameraComponents }
export const contentKinds: Record<string, ContentKind['schema'] | ContentKind> = {
  ...coreKinds,
  testState: testStateKind,
  export: exportKind,
  extension: extensionKind,
  assetSettings,
  ...shellKindsWith(catalog),
  ...kindsOf(catalog),
  ...effectKinds,
  ...figureKinds,
  ...sceneKinds,
  prefab3D: prefabKind({ components }),
  scene3D: sceneKind3D({ components }),
  cameras3D: camerasKind,
  ...physicsKinds2D,
  ...physicsKinds3D,
  ...worldKinds,
  ...sectorsKinds,
  ...appearanceKinds,
  scene2D: sceneKind2D({ components: { ...physicsComponents2D, ...lightModule2D().offers?.components2D } }),
  cameras2D,
  tilemap2D,
  path2D,
}
