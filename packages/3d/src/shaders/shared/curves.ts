import { vec3 } from 'three/tsl'
import type { Scalar, Triple } from './records.ts'

// The screen path grades after refraction. Undo its neutral ACES curve and exposure before mixing light.
export function decodeDisplay(colour: Triple, exposure: Scalar) {
  const mapped = colour.mul(colour)
  const a = vec3(2.51).sub(mapped.mul(2.43))
  const b = mapped.mul(0.59).sub(0.03)
  const root = b.mul(b).add(a.mul(mapped).mul(0.56)).sqrt()
  return b.add(root).div(a.mul(2)).div(exposure.max(0.000001))
}

export const peak = (colour: Triple) => colour.r.max(colour.g).max(colour.b)
export function shoulder(colour: Triple) {
  const top = peak(colour).toVar(),
    excess = top.sub(0.85).max(0).toVar()
  return colour.mul(
    excess
      .mul(excess)
      .div(excess.add(0.145).mul(top.max(0.001)))
      .oneMinus(),
  )
}

// Retro compresses only the top 15 percent. Invert that shoulder before mixing the bottom with sky light.
export function decodeShoulder(colour: Triple) {
  const top = peak(colour)
  const amount = top.sub(0.85).max(0)
  return colour.mul(
    amount
      .mul(amount)
      .div(amount.negate().add(0.145).max(0.002).mul(top.max(0.001)))
      .add(1),
  )
}
