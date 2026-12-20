import type { Result } from '@automataframework/core'
import {
  readGlb3D,
  readRig3D,
  readClips3D,
  bindClip3D,
  compose3D,
  clipLayer3D,
  poseFigure3D,
} from '../../../src/scene.ts'

function valueOf<Value>(result: Result<Value>) {
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.value
}

export function figure(bytes: Uint8Array) {
  const file = 'bendy.glb'
  const model = valueOf(readGlb3D(file, bytes))
  const rig = valueOf(readRig3D(model, file))
  const raw = valueOf(readClips3D(model, file))
  const clips = new Map(raw.map((clip) => [clip.name, valueOf(bindClip3D(clip, rig, model, file))]))
  return { rig, clips, model, raw }
}
export const root = compose3D({ x: 2, y: 0, z: 0 })
export const wave = { clip: 'Wave', ticks: 15, speed: 1, weight: 1, loop: false }
export function numbers(bytes: Uint8Array) {
  const { rig, clips } = figure(bytes)
  const matrices: number[] = []
  poseFigure3D(rig, [clipLayer3D(clips, [{ ...wave, ticks: 19 }])], root, matrices)
  return matrices
}
