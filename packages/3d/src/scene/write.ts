import { type ContentKind, writeContent } from '@automataframework/core'
import { type Scene3D, sceneKinds3D } from './schema.ts'

/** `writeContent` for a scene. Give the game's own kind when objects have components, so that it knows their fields. */
export function writeScene3D(scene: Scene3D, kind: ContentKind<Scene3D> = sceneKinds3D.scene3D): string {
  return writeContent(kind, scene)
}
