import { createHash } from 'node:crypto'
import { cosine, seededRandom, sine, type SkeletonModifier } from '@automataframework/core'
import { at, chain, fixture } from './fixture.ts'

export async function poseHashes() {
  const random = seededRandom(0x4a1f)
  const coordinate = () => 2 * random() - 1
  const solvers = ['lookAt', 'aim', 'boneConstraint', 'fabrikIK', 'splineIK'] as const
  const hashes = solvers.map(() => createHash('sha256'))
  using scene = await fixture()
  for (let sample = 0; sample < 1000; sample++) {
    const joints = chain()
    for (const joint of joints) {
      joint.position3D = at(coordinate(), coordinate(), coordinate())
      const angle = coordinate()
      joint.rotation3D = { x: 0, y: sine(angle), z: 0, w: cosine(angle) }
      const scale = 0.9 + random() * 0.2
      joint.scale3D = at(scale, scale, scale)
    }
    const target = { position3D: at(3 * coordinate(), 3 * coordinate(), 3 * coordinate()) }
    const head = { id: 'follow', joint: 'bone2', target, maxDegrees: random() * 180 }
    const tail = { id: 'reach', root: 'bone0', tip: 'bone5' }
    const modifiers: SkeletonModifier[] = [
      { ...head, type: 'lookAt' },
      { ...head, type: 'aim', axis3D: at(coordinate(), coordinate(), coordinate()) },
      { id: 'match', type: 'boneConstraint', joint: 'bone4', source: 'bone1', copy: ['position', 'rotation', 'scale'] },
      { ...tail, type: 'fabrikIK', target },
      { ...tail, type: 'splineIK', path: 'tail' },
    ]
    const rest = scene.pose([], joints)
    for (const [index, modifier] of modifiers.entries()) {
      const matrices = scene.pose([{ ...modifier, weight: 0.25 + random() * 0.75 }], joints)
      if (!matrices.every(Number.isFinite) || matrices.every((value, slot) => value === rest[slot]))
        throw Error(modifier.type + ' failed to pose sample ' + sample)
      hashes[index]!.update(new Float32Array(matrices))
    }
  }
  return Object.fromEntries(solvers.map((name, index) => [name, hashes[index]!.digest('hex')]))
}

if (import.meta.main) console.log(JSON.stringify(await poseHashes()))
