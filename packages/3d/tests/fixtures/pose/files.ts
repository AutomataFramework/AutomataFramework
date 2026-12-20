import { bendyFull } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

// Extend the fixture's tiny joint cubes along each bone so its bends are visible at phone size.
export function files() {
  const input = bendyFull()
  const { source, binary } = input
  const positions = source.accessors[0]!
  const points = new Float32Array(
    binary.buffer,
    binary.byteOffset + source.bufferViews[positions.bufferView]!.byteOffset,
    positions.count * 3,
  )
  const bones = source.skins[0]!.joints
  for (const [index, node] of bones.entries()) {
    const joint = source.nodes[node]!
    const name = joint.name!
    const child = source.nodes[joint.children?.[0] ?? -1]
    const size =
      name === 'head'
        ? [0.4, 0.42, 0.36]
        : name === 'pelvis'
          ? [0.57, 0.83, 0.31]
          : name.startsWith('spine')
            ? [0.55, 0.18, 0.29]
            : name.startsWith('hand')
              ? [0.16, 0.17, 0.13]
              : [0.14, 0.14, 0.14]
    if (/thumb|index|middle|ring|pinky|ball/.test(name)) continue
    for (let axis = 0; axis < 3; axis++) {
      const values = Array.from({ length: 36 }, (_, vertex) => points[index * 108 + vertex * 3 + axis]!)
      const centre = (Math.min(...values) + Math.max(...values)) / 2
      const delta =
        name === 'pelvis' && axis === 1
          ? 0.26
          : /head|hand/.test(name)
            ? 0
            : (child && 'translation' in child ? child.translation[axis]! : 0) / 2
      for (const [vertex, value] of values.entries()) {
        const width = Math.max(size[axis]!, Math.abs(delta) + 0.06)
        points[index * 108 + vertex * 3 + axis] = centre + delta / 2 + (value > centre ? width : -width) / 2
      }
    }
  }
  for (let axis = 0; axis < 3; axis++) {
    const values = points.filter((_, index) => index % 3 === axis)
    positions.min![axis] = Math.min(...values)
    positions.max![axis] = Math.max(...values)
  }
  return new Map([
    [
      'hero.json',
      Buffer.from(JSON.stringify({ format: 1, id: 'hero', kind: 'figure3D', model: 'body', surface: 'mesh' })),
    ],
    ['bendy.glb', glb(input)],
  ])
}
