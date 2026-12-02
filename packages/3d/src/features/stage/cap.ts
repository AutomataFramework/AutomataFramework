// A frame may come this much early and still be drawn, so a 60 a second screen is not cut to 30 by a frame that comes
// a hair before its time.
const give = 4

/**
 * The frame cap (30 or 60 a second): frames come as fast as the screen asks, and `ready` says no to any that comes
 * before the next one is due. Frames are due on a steady beat; after a stall the beat starts again from now.
 */
export function frameCap(cap: 30 | 60) {
  const gap = 1000 / cap
  let due = -Infinity
  return {
    ready(time: number): boolean {
      if (time < due - give) return false
      due = time - due > gap ? time + gap : due + gap
      return true
    },
  }
}
