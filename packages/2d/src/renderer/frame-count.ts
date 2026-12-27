import type { FrameStats, Renderer } from '@automataframework/core'
import { started } from './renderer.ts'
export { createStats } from '@automataframework/core'

/**
 * Returns draw statistics from the running renderer.
 * @param renderer - Renderer for the current view.
 */
export const frameStats = (renderer: Renderer): FrameStats => started(renderer).counter.stats()
