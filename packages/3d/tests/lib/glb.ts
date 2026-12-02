// Writes `.glb` files for the tests, so the fixture models are made by code anyone can read, not by a tool.

const pad = (n: number): number => (4 - (n % 4)) % 4

/** A `.glb`: the header, the JSON chunk (padded with spaces) and the binary chunk (padded with zeros). */
function glb(json: unknown, bin: Uint8Array = new Uint8Array(0)): Uint8Array {
  const text = new TextEncoder().encode(JSON.stringify(json))
  const jsonLength = text.length + pad(text.length)
  const binLength = bin.length + pad(bin.length)
  const total = 12 + 8 + jsonLength + (bin.length > 0 ? 8 + binLength : 0)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  view.setUint32(0, 0x46546c67, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, total, true)
  view.setUint32(12, jsonLength, true)
  view.setUint32(16, 0x4e4f534a, true)
  out.set(text, 20)
  out.fill(0x20, 20 + text.length, 20 + jsonLength)
  if (bin.length > 0) {
    const at = 20 + jsonLength
    view.setUint32(at, binLength, true)
    view.setUint32(at + 4, 0x004e4942, true)
    out.set(bin, at + 8)
  }
  return out
}

/** A crate: a box one unit each way, sitting on the ground (its node moves it up half a unit), in two browns. */
export function crate(): Uint8Array {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const faces: [number[], number[], number[]][] = [
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 0],
    ],
    [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0],
    ],
  ]
  for (const [face, [normal, u, v]] of faces.entries()) {
    const first = positions.length / 3
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      positions.push(...normal.map((n, i) => n * 0.5 + (u[i] ?? 0) * (a ?? 0) * 0.5 + (v[i] ?? 0) * (b ?? 0) * 0.5))
      normals.push(...normal)
      colors.push(...(face % 2 === 0 ? [0.72, 0.5, 0.28] : [0.55, 0.36, 0.2]))
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const floats = new Float32Array([...positions, ...normals, ...colors])
  const shorts = new Uint16Array(indices)
  const bin = new Uint8Array(floats.byteLength + shorts.byteLength)
  bin.set(new Uint8Array(floats.buffer), 0)
  bin.set(new Uint8Array(shorts.buffer), floats.byteLength)
  const count = positions.length / 3
  return glb(
    {
      asset: { version: '2.0', generator: 'automata tests' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0, translation: [0, 0.5, 0] }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
      materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }],
      accessors: [
        { bufferView: 0, componentType: 5126, count, type: 'VEC3', min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] },
        { bufferView: 0, byteOffset: count * 12, componentType: 5126, count, type: 'VEC3' },
        { bufferView: 0, byteOffset: count * 24, componentType: 5126, count, type: 'VEC3' },
        { bufferView: 1, componentType: 5123, count: indices.length, type: 'SCALAR' },
      ],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: floats.byteLength },
        { buffer: 0, byteOffset: floats.byteLength, byteLength: shorts.byteLength },
      ],
      buffers: [{ byteLength: bin.byteLength }],
    },
    bin,
  )
}

/** The broken models the tests read, each with what is wrong with it. */
export const broken = {
  'not-a-model.glb': new TextEncoder().encode('This is a note, not a model.\n'),
  'cut-short.glb': crate().slice(0, 300),
  'no-mesh.glb': glb({ asset: { version: '2.0' }, nodes: [], meshes: [], accessors: [], bufferViews: [] }),
}
