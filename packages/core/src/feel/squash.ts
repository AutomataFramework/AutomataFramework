import {
  secondOrderCeiling,
  secondOrderState,
  stepSecondOrder,
  type SecondOrderState,
} from '../dynamics/second-order.ts'
import type { Impact } from '../engine/types.ts'
import { clamp } from '../numbers/numbers.ts'
import { secondsFromTicks } from '../numbers/timers.ts'

type Response = { state: SecondOrderState; tick: number; ticks: number; impact: Impact }
const catchUp = 8
const dampingRatio = 0.45
const seconds = secondsFromTicks(1)
const ceiling = secondOrderCeiling(dampingRatio, seconds)

export function squashSettings(ticks: number) {
  const duration = secondsFromTicks(Math.max(1, ticks))
  const frequency = Math.min(1.5 / duration, ceiling)
  return { frequency, dampingRatio, initialResponse: 0 }
}

function advance(response: Response, tick: number) {
  const elapsed = tick - response.tick
  if (elapsed > catchUp || elapsed < 0) return false
  const settings = squashSettings(response.ticks)
  while (response.tick < tick) {
    response.state = stepSecondOrder(response.state, 0, settings, seconds)
    response.tick++
  }
  return Math.abs(response.state.value) > 0.0001 || Math.abs(response.state.velocity) > 0.0001
}

export function squashResponses() {
  const active = new Map<string, Response>()
  const pending: { key: string; impact: Impact; tick: number; amount: number; ticks: number }[] = []
  return {
    hit(key: string, impact: Impact, tick: number, amount: number, ticks: number) {
      pending.push({ key, impact, tick, amount, ticks })
    },
    clear() {
      active.clear()
      pending.length = 0
    },
    expire(tick: number) {
      while (pending.length && tick - pending[0]!.tick > catchUp) pending.shift()
      for (const [key, response] of active) if (tick - response.tick > catchUp) active.delete(key)
    },
    draw(tick: number) {
      this.expire(tick)
      for (const hit of pending) {
        const prior = active.get(hit.key)
        const state = prior && advance(prior, hit.tick) ? prior.state : secondOrderState()
        state.value = clamp(state.value + hit.amount, -1, 1)
        active.set(hit.key, { state, tick: hit.tick, ticks: hit.ticks, impact: hit.impact })
      }
      pending.length = 0
      for (const [key, response] of active) if (!advance(response, tick)) active.delete(key)
      return active.values()
    },
  }
}
