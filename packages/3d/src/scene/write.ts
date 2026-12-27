import { type ContentKind, writeContent } from '@automataframework/core'
import { type Scene3D, sceneKinds } from './schema.ts'

/**
 * `writeContent` for a scene. Give the game's own kind when objects have components, so that it knows their fields.
 * @param scene - Scene to serialise.
 * @param kind - Content definition used for writing.
 */
export function writeScene(scene: Scene3D, kind: ContentKind<Scene3D> = sceneKinds.scene3D): string {
  return writeContent(kind, scene)
}
