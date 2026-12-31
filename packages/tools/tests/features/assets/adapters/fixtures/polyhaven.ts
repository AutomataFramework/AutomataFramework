import { createHash } from 'node:crypto'
import { greyScan } from '../../../../../../world-builder/tests/fixture.ts'
import { image, type routes } from '../../../../lib/adapters.ts'

export function radiance(data: number[], resolution = '-Y 1 +X 4', magic = 'RADIANCE') {
  return Buffer.concat([
    Buffer.from('#?' + magic + '\nFORMAT=32-bit_rle_rgbe\n\n' + resolution + '\n'),
    Buffer.from(data),
  ])
}

export const pixels = [0, 0, 0, 0, 128, 64, 32, 128, 128, 64, 32, 129, 128, 64, 32, 130]
const panorama = radiance([...pixels, ...pixels], '-Y 2 +X 4')
const geometry = Buffer.concat([
  Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 1]).buffer),
  Buffer.from(new Float32Array([0, 0, 1, 0, 0, 1]).buffer),
  Buffer.from([0, 1, 2]),
])
export const jpeg = greyScan(32, 32, new Uint8Array(12))
export const parts = new Map([
  ['mesh.bin', geometry],
  ['textures/oak.jpg', jpeg],
])
export const triangle = {
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
  materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
  textures: [{ source: 0 }],
  images: [{ uri: 'textures/oak.jpg', name: 'oak' }],
  buffers: [{ uri: 'mesh.bin', byteLength: geometry.length }],
  bufferViews: [
    { buffer: 0, byteLength: 36 },
    { buffer: 0, byteOffset: 36, byteLength: 24 },
    { buffer: 0, byteOffset: 60, byteLength: 3 },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] },
    { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
    { bufferView: 2, componentType: 5121, count: 3, type: 'SCALAR' },
  ],
}

export function polyhavenRoutes(): ReturnType<typeof routes> {
  const network: ReturnType<typeof routes> = {
    'api.polyhaven.com/search': () => Response.json({ results: ['oak'] }),
    'api.polyhaven.com/info/oak': () => Response.json({ name: 'Dry oak' }),
  }
  function file(name: string, bytes: Uint8Array) {
    const path = 'dl.polyhaven.org/' + name
    network[path] = () => new Response(Buffer.from(bytes))
    return { url: 'https://' + path, md5: createHash('md5').update(bytes).digest('hex') }
  }
  const include = Object.fromEntries([...parts].map(([name, bytes]) => [name, file(name, bytes)]))
  const gltf = { ...file('oak.gltf', Buffer.from(JSON.stringify(triangle))), include }
  const map = (name: string) => ({ '1k': { png: file(name + '.png', image) } })
  const manifest = {
    Diffuse: map('diffuse'),
    nor_gl: map('normal'),
    arm: map('arm'),
    Displacement: map('height'),
    hdri: { '1k': { hdr: file('oak.hdr', panorama) } },
    gltf: { '1k': { gltf } },
  }
  network['api.polyhaven.com/files/oak'] = () => Response.json(manifest)
  return network
}
