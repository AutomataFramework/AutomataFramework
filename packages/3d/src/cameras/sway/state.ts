import {
  headBob,
  rendererShared,
  secondOrderState,
  secondsFromTicks,
  stepSecondOrder,
  type Renderer,
  type SecondOrderSettings,
} from '@automataframework/core'
import { landingResponse } from './response.ts'

/** Draw-time eye movement. Distances are metres and angles are radians. */
export type ShotSway = {
  roll: number
  rollResponse: SecondOrderSettings
  bob: { up: number; across: number; nod: number }
  bobResponse: SecondOrderSettings
  pace: number
  stridePhase: number
  nod: number
  nodResponse: SecondOrderSettings
}

const rest = () => ({ roll: secondOrderState(), envelope: secondOrderState(), nod: secondOrderState() })
type State = ReturnType<typeof rest> & { gameTick: number; drawn?: number; active?: string }
export const swayState = rendererShared<State>('camera sway', {
  create: () => ({ ...rest(), gameTick: 0 }),
  shutdown(state) {
    delete state.drawn
    delete state.active
  },
})

export function prepareSway(renderer: Renderer, tick: number, active: string, blending: boolean) {
  const state = renderer.shared(swayState)
  if (state.active !== active && !blending) delete state.drawn
  state.active = active
  state.gameTick = tick
}

export function swayFor(
  renderer: Renderer,
  strideWave: (phase: number) => { vertical: number; across: number },
  sway?: ShotSway,
) {
  const state = renderer.shared(swayState)
  if (!sway) {
    delete state.drawn
    return
  }
  const tick = state.gameTick
  if (state.drawn === undefined || tick < state.drawn) {
    Object.assign(state, rest())
    state.drawn = tick - 1
  }
  const seconds = secondsFromTicks(1)
  for (let remaining = Math.min(8, tick - state.drawn); remaining > 0; remaining--) {
    state.roll = stepSecondOrder(state.roll, sway.roll, sway.rollResponse, seconds)
    state.envelope = stepSecondOrder(state.envelope, sway.pace, sway.bobResponse, seconds)
    state.nod = landingResponse(state.nod, remaining === 1 ? sway.nod : 0, sway.nodResponse)
  }
  state.drawn = tick
  const wave = strideWave(sway.stridePhase + 0.75)
  const envelope = headBob(renderer) ? state.envelope.value : 0
  const step = envelope * wave.vertical
  return {
    up: sway.bob.up * step,
    across: sway.bob.across * envelope * wave.across,
    pitch: sway.bob.nod * step + state.nod.value,
    roll: state.roll.value,
  }
}
