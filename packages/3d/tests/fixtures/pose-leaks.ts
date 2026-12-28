import { checkPoses, findLayerLeaks } from '../../src/bake.ts'
import type { Rig } from '../../src/rig/rig.ts'

export function poseReport({ rig, mesh, splats }: { rig: Rig; mesh: number[]; splats: number[] }) {
  if ('Buffer' in globalThis || 'process' in globalThis) throw Error('Unexpected Node globals')
  const poses = checkPoses(rig).map(({ name, rotations }) => [name, Array.from(rotations)])
  const leaks = findLayerLeaks(Uint8Array.from(mesh), Uint8Array.from(splats), {
    boneMap: { spine: 'hinge' },
    width: 32,
    height: 64,
  })
  return JSON.stringify({ poses, leaks })
}

Object.assign(globalThis, { poseReport })
