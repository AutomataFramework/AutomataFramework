import type { ContentKind } from '@automataframework/core'
import { physicsFor } from './physics.ts'
import { besideOrNext } from '../lib/beside.ts'
import type { KindMap } from './read-model.ts'

/** The kind of a 2D game's scene files, from the `2d` package beside the game. */
export async function sceneKinds2DFor(
  cwd: string,
  extra: Record<string, ContentKind['schema']> = {},
): Promise<KindMap> {
  const drawing = await besideOrNext<{
    scene2D?: ContentKind
    sceneKind2D?(options: { components: Record<string, ContentKind['schema']> }): ContentKind
    cameras2D?: ContentKind
    tilemap2D?: ContentKind
    path2D?: ContentKind
  }>(cwd, '@automataframework/2d', 'index')
  const kinds: KindMap = {}
  for (const kind of [drawing?.scene2D, drawing?.cameras2D, drawing?.tilemap2D, drawing?.path2D])
    if (kind) kinds[kind.name] = kind
  const components = (await physicsFor(cwd))?.physicsComponents2D
  if ((components || Object.keys(extra).length) && drawing?.sceneKind2D)
    kinds.scene2D = drawing.sceneKind2D({ components: { ...components, ...extra } })
  return kinds
}
