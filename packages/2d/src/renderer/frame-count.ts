import { type FrameStats, createStats, partOf } from '@automataframework/core'
export { type FrameStats, createStats } from '@automataframework/core'

// One counter per running game, kept in its context.
const key = Symbol('2d frame count')
const own = (): ReturnType<typeof createStats> => partOf(key, () => createStats(() => performance.now()))

/** The provided game's frame counter. */
export const frameCounter: ReturnType<typeof createStats> = {
  count: (kind) => own().count(kind),
  time: (part, ms) => own().time(part, ms),
  frameDone: () => own().frameDone(),
  stats: () => own().stats(),
}

/** The frame rate now, the lowest seen since the page warmed up, and where the last frame's time went. */
export const frameStats = (): FrameStats => frameCounter.stats()
