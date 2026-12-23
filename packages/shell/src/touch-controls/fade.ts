/** How long after the last touch the on-screen buttons start to fade, in milliseconds. */
export const fadeAfterMs = 2000
/** How much a faded button shows. */
const faded = 0.86

/**
 * How much the on-screen buttons show: their own strength (the player's "How much the buttons show") for two seconds
 * after a touch, then 86% at most. While they are being moved they never fade.
 */
export function strengthOf(own: number, sinceTouchMs: number, editing: boolean): number {
  if (editing || sinceTouchMs < fadeAfterMs) return own
  return Math.min(faded, own)
}
