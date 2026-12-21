// Interpolating after skinning preserves the cross terms lost by blending
// positions and influences independently. The fourth channel is reserved.
export function sampleCenters3D(
  vertices: Float32Array,
  skin: Float32Array,
  attributes: Float32Array,
  triangles: readonly number[],
  rows: Float32Array,
  offsets: Float32Array,
  into: Float32Array,
) {
  const indices = new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
  for (let point = 0; point < triangles.length; point += 4) {
    const start = triangles[point]! * 3
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0
      for (let corner = 0; corner < 3; corner++) {
        const vertex = start + corner
        const base = vertex * 11
        const share = triangles[point + corner + 1]!
        for (let j = vertex * 8; j < vertex * 8 + 4; j++) {
          const row = indices[j]! * 12 + axis * 4
          let position = rows[row + 3]!
          for (let i = 0; i < 3; i++) position += rows[row + i]! * vertices[base + i]!
          const offset = offsets[attributes[j]! * 4 + axis]!
          sum += share * (skin[j + 4]! * position + attributes[j + 4]! * offset)
        }
      }
      into[point + axis] = sum
    }
  }
  return into
}
