import type { FrameStats, Renderer } from '@automataframework/core'
import { started } from './renderer.ts'
export { createStats } from '@automataframework/core'

export const frameStats = (renderer: Renderer): FrameStats => started(renderer).counter.stats()
