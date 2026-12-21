import { vintageBox3D } from '../packages/vintage-3d/src/features/look/box.ts'
import { pack } from '../packages/3d/src/features/glb-write/write.ts'
import { writePng } from '../packages/build-3d/src/features/pictures/png.ts'

export function quayCrate() {
  const positions: number[] = [],
    uv: number[] = [],
    colours: number[] = []
  const timber = [0.58, 0.38, 0.21],
    iron = [0.24, 0.31, 0.36]
  function plank(x: number, y: number, z: number, w: number, h: number, d: number, tint = timber, angle = 0) {
    const box = vintageBox3D('wood', { x: 0, y: 0, z: 0 }, { x: w, y: h, z: d }, 1)
    const c = Math.cos(angle),
      s = Math.sin(angle)
    for (let i = 0; i < 36; i++) {
      const u = box.positions[3 * i]!,
        v = box.positions[3 * i + 1]!
      positions.push(x + c * u - s * v, y + s * u + c * v, z + box.positions[3 * i + 2]!)
      uv.push(box.uv[i * 2]!, box.uv[i * 2 + 1]!)
      colours.push(...tint)
    }
  }
  for (let i = 0; i < 6; i++) plank(0, 0.15 + i * 0.14, 0, 1.09, 0.136, 0.93, [0.49 - (i % 2) * 0.07, 0.26, 0.13])
  for (const side of [-1, 1]) {
    plank(0, 0.5 + side * 0.45, 0, 1.2, 0.1, 1.05)
    for (const end of [-1, 1]) {
      plank(0.54 * side, 0.5, 0.455 * end, 0.12, 0.8, 0.12)
      for (const y of [0.08, 0.92]) {
        plank(0.54 * side, y, 0.479 * end, 0.12, 0.16, 0.09, iron)
        plank(0.54 * side, y, 0.522 * end, 0.034, 0.034, 0.006)
      }
    }
    plank(0, 0.5, side * 0.49, 1.14, 0.11, 0.06, timber, side * 0.67)
    plank(0.56 * side, 0.5, 0, 0.08, 0.1, 0.8)
  }
  const pixels = new Uint8Array(128 * 128 * 4)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const grain = 202 + Math.round(24 * Math.sin(y * 0.72 + Math.sin(x / 13)) + ((17 * x + 43 * y) % 19))
      pixels.set([grain, grain, grain, 255], (128 * y + x) * 4)
    }
  const image = writePng({ width: 128, height: 128, pixels })
  // Split faces at their centres so the example exercises real edge collapses.
  const data = [positions, uv, colours].map((values) => {
    const stride = (values.length * 3) / positions.length
    const result: number[] = []
    for (let i = 0; i < values.length; i += 3 * stride) {
      const corner = (j: number) => values.slice(i + j * stride, i + (j + 1) * stride)
      const center = corner(0).map((value, j) => (value + corner(1)[j]! + corner(2)[j]!) / 3)
      for (let j = 0; j < 3; j++) result.push(...corner(j), ...corner((j + 1) % 3), ...center)
    }
    return Buffer.from(new Float32Array(result).buffer)
  })
  const accessors = ['VEC3', 'VEC2', 'VEC3'].map((type, bufferView) => ({
    type,
    bufferView,
    count: positions.length,
    componentType: 5126,
  }))
  data.push(Buffer.from(image))
  const bufferViews = data.map((part, i) => ({
    buffer: 0,
    byteOffset: data.slice(0, i).reduce((sum, b) => sum + b.length, 0),
    byteLength: part.length,
  }))
  const binary = Buffer.concat([...data, Buffer.alloc((4 - (image.length % 4)) % 4)])
  return pack(
    {
      asset: { version: '2.0' },
      buffers: [{ byteLength: binary.length }],
      bufferViews,
      accessors,
      images: [{ bufferView: 3, mimeType: 'image/png' }],
      textures: [{ source: 0 }],
      materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1, COLOR_0: 2 }, material: 0 }] }],
    },
    binary,
  )
}
