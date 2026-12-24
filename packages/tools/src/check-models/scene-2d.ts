import type { ContentKind } from '@automataframework/core'
import { besideOrNext } from '../lib/beside.ts'
import type { KindMap } from './read-model.ts'

/** The kind of a 2D game's scene files, from the `2d` package beside the game. */
export async function sceneKinds2DFor(cwd: string): Promise<KindMap> {
  const drawing = await besideOrNext<{ scene2D?: ContentKind }>(cwd, '@automataframework/2d', 'index')
  return drawing?.scene2D ? { scene2D: drawing.scene2D } : {}
}
