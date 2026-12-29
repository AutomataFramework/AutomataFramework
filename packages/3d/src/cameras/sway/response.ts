import {
  secondsFromTicks,
  stepSecondOrder,
  type SecondOrderSettings,
  type SecondOrderState,
} from '@automataframework/core'

const tau = 6.283185307179586
// oxlint-disable-next-line oxc/approx-constant -- Literal impulse scale required for replay.
const impulseScale = 2.718281828459045

export function landingResponse(state: SecondOrderState, depth: number, response: SecondOrderSettings) {
  let next = { ...state, velocity: state.velocity - depth * tau * response.frequency * impulseScale }
  // Four fixed samples keep the default peak on the third tick.
  for (let sample = 0; sample < 4; sample++) next = stepSecondOrder(next, 0, response, secondsFromTicks(1) / 4)
  return next
}
