import { checkPoses, findLayerLeaks, writeStaticSplats } from '../../../src/bake.ts'
import { crate, glb } from '../../lib/glb.ts'
import { template } from '../rig/templates.ts'

export function sample() {
  const figure = crate(true)
  Object.assign(figure.source.nodes[1]!, { name: 'hinge' })
  Object.assign(figure.source.meshes[0]!.primitives[0]!, { extras: { automataLayer: 1 } })
  const splats = writeStaticSplats({
    positions: Float32Array.of(0, 0, 0),
    scales: Float32Array.of(8, 8, 8),
    opacity: Float32Array.of(1),
    colours: Float32Array.of(1, 1, 1),
    rotations: Float32Array.of(0, 0, 0, 1),
  })
  return { mesh: glb(figure), splats }
}

export function report() {
  const { mesh, splats } = sample()
  const poses = checkPoses(template('boy')).map(({ name, rotations }) => [name, Array.from(rotations)])
  const leaks = findLayerLeaks(mesh, splats, { boneMap: { spine: 'hinge' }, width: 32, height: 64 })
  return { poses, leaks }
}

if (import.meta.main) console.log(JSON.stringify(report()))
