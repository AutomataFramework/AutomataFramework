import type { ContentKind } from '@automataframework/core'
import type { ZodType } from 'zod'
import { besideOrNext } from '../lib/beside.ts'

/** The kind of a 2D game's scene files, from the `2d` package beside the game. */
export async function sceneKinds2DFor(cwd: string): Promise<Record<string, ZodType>> {
  const drawing = await besideOrNext<{ scene2D?: ContentKind }>(cwd, '@automataframework/2d', 'index')
  return drawing?.scene2D ? { scene2D: drawing.scene2D.schema } : {}
}
