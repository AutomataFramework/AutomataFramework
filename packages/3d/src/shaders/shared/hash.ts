import { float, uint } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Scalar } from './records.ts'

export function cellNoise(index: Scalar | Node<'uint'>, frame: Scalar | Node<'uint'>) {
  const seed = uint(index).add(uint(frame).mul(0x9e3779b9)).toVar()
  const first = seed.bitXor(seed.shiftRight(16)).mul(0x7feb352d).toVar()
  const last = first.bitXor(first.shiftRight(15)).mul(0x846ca68b).toVar()
  return float(last.bitXor(last.shiftRight(16)).shiftRight(8)).div(16777216)
}
