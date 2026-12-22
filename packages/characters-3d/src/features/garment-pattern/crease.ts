import { sine } from '@automataframework/core'
import { smooth } from '../cloth-tube/tube.ts'
import { noise } from './weave.ts'

/** How deep a fold runs at a place in a panel's square, from 0 to 1. */
export type Crease3D = (u: number, v: number) => number

const near = (distance: number) => 1 / (1 + distance * distance * distance * distance)

/** Soft broken folds gather at the elbow and knee and stack above a cuff. Returns 0 to 1. */
export function crease(at: number, turn: number, bend: number, stack: number) {
  const around = Math.abs(turn - Math.floor(turn) - 0.5) * 6
  const warp = noise(around + 3, at / 0.06) + 0.6 * noise(around * 2.1 + 9, at / 0.03 + 5)
  const slant = 0.11 * sine(2 * Math.PI * turn) + 0.045 * warp
  const fold = (length: number, seed: number) => {
    const wave = 0.5 + 0.5 * sine((2 * Math.PI * (at + slant)) / length + seed)
    return wave * wave * smooth(2.2 * noise(around * 1.3 + seed, (at + slant) / length + seed) - 0.55)
  }
  const pull = Math.min(1, 0.9 * near(bend / 0.08) + near((stack - 0.07) / 0.07) + 0.16)
  return Math.min(1, fold(0.062, 1.3) + 0.6 * fold(0.037, 4.1)) * pull * smooth((stack - 0.045) / 0.03)
}
