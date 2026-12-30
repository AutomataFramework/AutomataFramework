import type { Panner } from './panning.ts'
import type { SoundPlan } from './plan.ts'
import type { SoundOptions, Listener2D } from '../requests/position.ts'
import type { Listener3D } from '../requests/sound-position-3d.ts'

export type Location = { options: SoundOptions; listener2D: Listener2D | undefined; listener3D: Listener3D | undefined }
export type Playing = {
  sound: string
  at: number
  end: number
  node: AudioBufferSourceNode
  level: number
  fade?: number
  fadeOut?: number
  gain?: GainNode | undefined
  panner?: Panner | undefined
}
export type Route = {
  bus: string
  gains: GainNode[]
  location(): Location | undefined
  start(route: Route, location: Location | undefined, playing: Playing): void
}
// Keep each observation on its Web Audio object for exactly that object's lifetime.
function slot<Target extends object, Value>() {
  const key = Symbol()
  type Owner = Target & { [key]?: Value }
  return {
    get: (target: Target) => (target as Owner)[key],
    set(target: Target, value: Value) {
      const owner = target as Owner
      owner[key] = value
    },
  }
}
// AudioParam.value can be a render block behind, including at time zero offline.
export const levelsAt = /* @__PURE__ */ slot<AudioParam, (now: number) => number>()
export const routes = /* @__PURE__ */ slot<AudioNode, Route>()
export const stops = /* @__PURE__ */ slot<AudioBufferSourceNode, (time?: number) => void>()
export function follow(input: GainNode, output: AudioNode) {
  const route = routes.get(output)
  if (route) routes.set(input, { ...route, gains: [input, ...route.gains] })
}
export function observe(output: AudioNode, clip: SoundPlan['clips'][number]) {
  const route = routes.get(output)
  if (!route) return
  const location = route.location()
  return (playing: Omit<Playing, 'sound'>) => {
    const level =
      location?.options.position2D || location?.options.position3D
        ? (location.options.volume ?? 1) * clip.gain
        : playing.level
    route.start(route, location, { ...playing, level, sound: clip.id })
  }
}
