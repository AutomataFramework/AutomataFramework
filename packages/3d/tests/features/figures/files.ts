import { bendy, checked } from '../../lib/figure-fixture.ts'
import { readGlb3D, readSkin3D } from '../../../src/scene.ts'
import { glb, splatFile } from '../../lib/glb.ts'
export function files(surface?: string, textured = true) {
  const input = bendy()
  if (!textured) Reflect.deleteProperty(input.source.meshes[0]!.primitives[0]!, 'material')
  return new Map([
    ['hero.json', Buffer.from(JSON.stringify({ format: 1, id: 'hero', kind: 'figure3D', model: 'body', surface }))],
    ['bendy.glb', glb(input)],
    ['bendy.splat.glb', bendySplats()],
    ['crate.glb', glb()],
  ])
}
export function reader(surface: string) {
  const data = files(surface, false)
  return async (path: string) => new Blob([new Uint8Array(data.get(path)!)])
}

function bendySplats() {
  const input = bendy()
  const model = checked(readGlb3D('bendy.glb', glb(input)))
  const { joints, weights } = checked(readSkin3D(model, 'bendy.glb')).primitives[0]!
  const file = splatFile(model.meshes[0]!.positions, false, false, true)
  const bones = input.source.skins[0]!.joints.toReversed()
  function offset(name: string) {
    const accessor = file.source.accessors[file.attributes[name]!]!
    return file.source.bufferViews[accessor.bufferView]!.byteOffset
  }
  file.binary.set(
    joints.map((index) => bones.length - 1 - index),
    offset('JOINTS_0'),
  )
  file.binary.set(new Uint8Array(new Float32Array(weights).buffer), offset('WEIGHTS_0'))
  return glb({
    binary: file.binary,
    source: {
      ...file.source,
      nodes: input.source.nodes,
      scenes: input.source.scenes,
      skins: [{ joints: bones }],
      animations: [],
    },
  })
}
