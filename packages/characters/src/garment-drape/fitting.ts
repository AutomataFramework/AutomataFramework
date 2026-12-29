import { skirtSupport } from '../garment-support/skirt.ts'
import { clearance } from '../garment-clearance/clearance.ts'
import { bodySupports } from '../garment-support/support.ts'
import type { BodyMesh } from '../garment-cut/garment-fit.ts'
import { mannequin3D, type Mannequin3D } from '../garment-form/mannequin.ts'
import { clothWeights3D } from './bind.ts'
import { last3D } from '../footwear/last.ts'

const keep = <Key extends (number | boolean | undefined)[], Value>(make: (...key: Key) => Value) => {
  const made = new Map<string, Value>()
  return (...key: Key) => {
    const name = key.join()
    if (!made.has(name)) made.set(name, make(...key))
    return made.get(name)!
  }
}
export type Fitting3D = ReturnType<typeof fitting3D>
/** Measure a body once, so every garment shares its forms, joint weights and boot lasts. */
export function fitting3D(body: BodyMesh) {
  const solver = keep((band: boolean) => clearance(body, undefined, band))
  const settle = (band = false) => solver(band)
  const supports = keep(() => bodySupports(body))
  let limbs: Pick<Mannequin3D, 'arm' | 'leg'> | undefined
  const figure = keep((hang?: number) => {
    const form = mannequin3D(body, hang, supports())
    // Only the trunk depends on how the cloth hangs.
    limbs ??= { arm: form.arm, leg: form.leg }
    return { ...form, ...limbs }
  })
  const skirt = keep(() => {
    const form = figure()
    return skirtSupport(supports(), form.joint('pelvis'), form.ankle)
  })
  const weigh = keep(() => clothWeights3D(body))
  const lasts = (lining?: Parameters<typeof last3D>[6]) =>
    keep((hang: number | undefined, side: number, shaftEase: number, rise: number, ease: number = shaftEase) =>
      last3D(body, figure(hang), side > 0 ? 1 : -1, ease, rise, shaftEase, lining),
    )
  return { body, figure, weigh, lasts, settle, skirt }
}
