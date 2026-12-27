import type { DeepReadonly } from '../content-set/snapshot.ts'

/** Tracks ground contact, buffered input and jumps in the air. */
export type JumpTimers = {
  lastGround: number | null
  pressed: number | null
  airJumps: number
  cut: boolean
}

/** Tunes jump buffering and airborne behaviour. */
export type JumpSettings = {
  jumpSpeed: number
  coyoteTicks: number
  jumpBufferTicks: number
  airJumps: number
  hopCut: number
  apexSpeed: number
  apexGravity: number
}

/**
 * Pass gameTick(simulation). Rise is positive upward in either dimension.
 * @param timers - Previous timing state.
 * @param input - Pressed and held jump controls.
 * @param tick - Current game tick.
 * @param settings - Jump timing rules.
 */
export function jumpTiming(
  timers: DeepReadonly<JumpTimers>,
  input: { jumpPressed: boolean; jumpHeld: boolean },
  { rise, grounded }: { rise: number; grounded: boolean },
  tick: number,
  settings: JumpSettings,
) {
  let { lastGround, pressed, airJumps, cut } = timers
  if (grounded) {
    lastGround = tick
    airJumps = 0
    cut = false
  }
  if (input.jumpPressed) pressed = tick
  const regular = lastGround !== null && tick - lastGround <= settings.coyoteTicks
  const jumped =
    settings.jumpSpeed > 0 &&
    pressed !== null &&
    tick - pressed <= settings.jumpBufferTicks &&
    (regular || airJumps < settings.airJumps)
  if (jumped) {
    if (!regular) airJumps++
    lastGround = pressed = null
    cut = false
    rise = settings.jumpSpeed
  }
  if (rise > 0 && !input.jumpHeld && !cut && settings.hopCut && lastGround === null && !grounded) {
    rise *= settings.hopCut
    cut = true
  }
  const light = input.jumpHeld && Math.abs(rise) < settings.apexSpeed
  return {
    timers: { lastGround, pressed, airJumps, cut },
    jumped,
    rise,
    gravityShare: (light && settings.apexGravity) || 1,
  }
}
