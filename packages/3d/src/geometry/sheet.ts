import type { RenderType } from '@automataframework/core'

/** Identifies the pooled storage attribute for a drawn sheet. */
export type SheetRows = {
  slot: number
  attribute: RenderType<'bufferAttribute'>
}
