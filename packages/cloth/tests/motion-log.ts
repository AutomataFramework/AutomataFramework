import { clamp, cosine, secondsFromTicks, sine, smoothStep } from '@automataframework/core'

export const seed = 1729
const still = { x: 0, y: 0, z: 0 }
const walk = { ticks: 96, speed: 1.4 }
const turn = { ticks: 48, speed: 0, yaw: Math.PI }
const stop = { ticks: 60, speed: 0 }
const run = { ticks: 90, speed: 6 }
const sharp = { ticks: 18, speed: 6, yaw: Math.PI / 2 }
const head = { ticks: 36, speed: 0, neck: 1.2 }
const gusts = [
  { ticks: 60, speed: 0, wind: { ...still, x: 6 } },
  { ticks: 60, speed: 0, wind: { ...still, z: 6 } },
  stop,
]
type Input = {
  ticks: number
  speed: number
  wind?: typeof still
  yaw?: number
  neck?: number
  motion?: 0 | 1 | 2
  remove?: boolean
}
type Take = { cast: string[]; camera: 'pair' | 'scalp' | 'side' | 'rear' | 'hems'; inputs: Input[] }
const pair = ['keeper', 'watchman']
const cycle = [
  { ticks: 4, speed: 0, remove: true },
  { ticks: 6, speed: 0 },
]
export const takes: Record<string, Take> = {
  H1: { cast: pair, camera: 'pair', inputs: [walk, turn, stop] },
  H2: { cast: ['keeper'], camera: 'scalp', inputs: [walk, turn, stop] },
  H3: { cast: ['keeper'], camera: 'side', inputs: [walk, stop] },
  H4: { cast: ['keeper'], camera: 'side', inputs: [walk, run, stop] },
  H5: { cast: ['keeper'], camera: 'rear', inputs: [run, sharp, stop] },
  H6: { cast: ['straight'], camera: 'rear', inputs: [head, stop] },
  H7: { cast: ['keeper'], camera: 'scalp', inputs: [turn, ...gusts] },
  H8: { cast: ['hat'], camera: 'side', inputs: [walk, turn, ...gusts] },
  H9: { cast: ['keeper'], camera: 'rear', inputs: [head, ...gusts] },
  H10: { cast: pair, camera: 'pair', inputs: gusts },
  H11: { cast: ['keeper'], camera: 'rear', inputs: [walk, run, sharp, stop, ...gusts] },
  H12: { cast: ['skirt', 'watchman'], camera: 'hems', inputs: [walk, turn, stop] },
  H13: {
    cast: pair,
    camera: 'pair',
    inputs: [
      { ...walk, motion: 1 },
      { ...turn, motion: 2 },
    ],
  },
  H14: {
    cast: ['keeper'],
    camera: 'pair',
    inputs: [{ ticks: 12, speed: 0 }, ...Array.from({ length: 5 }, () => cycle).flat()],
  },
}

export function frames({ inputs }: Take) {
  let x = 0,
    z = 0,
    yaw = 0,
    neck = 0
  return inputs.flatMap((input) => {
    const start = yaw
    const from = neck
    return Array.from({ length: input.ticks }, (_, index) => {
      const grade = smoothStep(clamp((index + 1) / input.ticks))
      yaw = start + (input.yaw ?? 0) * grade
      neck = from + (input.neck ?? 0) * grade
      x += secondsFromTicks(1) * input.speed * sine(yaw)
      z += secondsFromTicks(1) * input.speed * cosine(yaw)
      return {
        x,
        z,
        yaw,
        neck,
        speed: input.speed,
        wind: input.wind ?? still,
        motion: input.motion ?? 0,
        remove: !!input.remove,
      }
    })
  })
}
