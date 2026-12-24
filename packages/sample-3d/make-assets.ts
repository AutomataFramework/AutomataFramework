import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sourceHook } from '../../scripts/source-3d.ts'
import { bendyFull, checked } from '../3d/tests/lib/figure-fixture.ts'
import { glb } from '../3d/tests/lib/glb.ts'
import keeper from './public/figures/keeper.json' with { type: 'json' }

export async function loadBaker() {
  const hook = await sourceHook()
  try {
    return (await import('../3d/src/bake.ts')).bakeModel3D
  } finally {
    hook?.deregister()
  }
}

type Box = [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  offset: number,
  drop: number,
  texel: number,
]
const boxes: Record<string, Box> = {
  pelvis: [0, 0, 0, 0.43, 0.29, 0.32, 0, 0.04, 8],
  spine_01: [0, 0.2, 0, 0.46, 0.25, 0.31, 0, 0, 8],
  spine_02: [0, 0.08, 0, 0.44, 0.13, 0.3, 0, 0, 11],
  spine_03: [0, 0.08, 0, 0.46, 0.12, 0.31, 0, 0, 8],
  spine_04: [0, 0.08, 0, 0.48, 0.12, 0.32, 0, 0, 8],
  spine_05: [0, 0.08, 0, 0.5, 0.1, 0.32, 0, 0, 8],
  neck_01: [0, 0.06, 0, 0.32, 0.1, 0.34, 0, 0, 11],
  neck_02: [0, 0.04, 0, 0.18, 0.1, 0.17, 0, 0, 15],
  head: [0, 0.15, 0, 0.34, 0.34, 0.34, 0, 0, 14],
  clavicle: [0.16, 0, 0, 0.22, 0.12, 0.26, 0, 0, 8],
  upperarm: [0.15, 0, 0, 0.38, 0.17, 0.18, 0.16, 0, 8],
  lowerarm: [0.34, 0, 0, 0.36, 0.15, 0.16, 0.15, 0, 4],
  hand: [0.32, 0, 0, 0.14, 0.15, 0.15, 0.03, 0, 15],
  thigh: [0.13, -0.09, 0, 0.19, 0.48, 0.23, 0, -0.21, 0],
  calf: [0, -0.43, 0, 0.18, 0.46, 0.21, 0, -0.21, 4],
  foot: [0, -0.43, 0, 0.2, 0.13, 0.32, 0, 0.05, 0],
  ball: [0, 0, 0.14, 0.2, 0.1, 0.15, 0, 0.04, 0],
}

function keeperModel() {
  const { source, binary } = bendyFull()
  const skin = source.skins[0]!
  function floats(index: number, width: number) {
    const accessor = source.accessors[index]!
    return new Float32Array(
      binary.buffer,
      binary.byteOffset + source.bufferViews[accessor.bufferView]!.byteOffset,
      accessor.count * width,
    )
  }
  const points = floats(0, 3)
  const texture = floats(1, 2)
  const inverse = floats(skin.inverseBindMatrices, 16)
  // Fit bendyFull's joint boxes to the capsule. Its armature is at half scale.
  const origins = new Map<number, number[]>()
  for (const [index, node] of skin.joints.entries()) {
    const joint = source.nodes[node]!
    if (!('translation' in joint)) throw new Error('Expected a joint.')
    const name = joint.name!
    const side = name.endsWith('_l') ? -1 : 1
    const part = name.replace(/_[lr]$/, '')
    const [x, y, z, width, height, depth, offset, drop, texel] = boxes[part] ?? [
      0.018,
      joint.translation[1]! * 0.1,
      0,
      0.03,
      0.03,
      0.04,
      0,
      0,
      15,
    ]
    const origin = origins.get(node) ?? [0, 0, 0]
    const centre = [side * x, y, z].map((value, axis) => {
      joint.translation[axis] = value * 2
      const world = origin[axis]! + value
      inverse[index * 16 + 12 + axis] = -2 * world
      return world
    })
    for (const child of joint.children ?? []) origins.set(child, centre)
    const start = index * 108
    const corners = points.slice(start, start + 108)
    const lows = [0, 1, 2].map((axis) => Math.min(...corners.filter((_, slot) => slot % 3 === axis)))
    for (let vertex = 36 * index; vertex < 36 * (index + 1); vertex++) {
      texture[vertex * 2] = ((texel % 4) + 0.5) / 4
      texture[vertex * 2 + 1] = (Math.floor(texel / 4) + 0.5) / 4
      for (const [axis, size] of [width, height, depth].entries()) {
        const value = points[vertex * 3 + axis]!
        points[vertex * 3 + axis] =
          centre[axis]! + [side * offset, drop, 0][axis]! + (value === lows[axis] ? -0.5 : 0.5) * size
      }
    }
  }
  for (let axis = 0; axis < 3; axis++) {
    const values = points.filter((_, index) => index % 3 === axis)
    source.accessors[0]!.min![axis] = Math.min(...values)
    source.accessors[0]!.max![axis] = Math.max(...values)
  }
  const chunks = [binary]
  const buffer = source.buffers[0]!
  function clip(name: string, tracks: [string, number, number, number][]) {
    const channels = tracks.map(([bone], sampler) => ({
      sampler,
      target: { node: source.nodes.findIndex((node) => node.name === bone), path: 'rotation' },
    }))
    const samplers = tracks.map(([, axis, from, to]) => {
      const values = [from, to, from].flatMap((angle) => {
        const rotation = [0, 0, 0, Math.cos(angle / 2)]
        rotation[axis] = Math.sin(angle / 2)
        return rotation
      })
      const bytes = Buffer.from(new Float32Array(values).buffer)
      chunks.push(bytes)
      const bufferView =
        source.bufferViews.push({ buffer: 0, byteOffset: buffer.byteLength, byteLength: bytes.length }) - 1
      buffer.byteLength += bytes.length
      const output = source.accessors.push({ type: 'VEC4', componentType: 5126, count: 3, bufferView }) - 1
      return { input: source.animations[0]!.samplers[0]!.input, output, interpolation: 'LINEAR' }
    })
    return { name, channels, samplers }
  }
  source.animations = [
    clip('idle', [
      ['head', 0, -0.035, 0.035],
      ['upperarm_l', 2, 1.41, 1.46],
      ['upperarm_r', 2, -1.41, -1.46],
    ]),
    clip('walk', [
      ['thigh_l', 0, -0.32, 0.32],
      ['thigh_r', 0, 0.32, -0.32],
      ['clavicle_l', 0, 0.35, -0.35],
      ['clavicle_r', 0, -0.35, 0.35],
    ]),
    clip('wave', [
      ['upperarm_r', 2, 0.9, 1.2],
      ['lowerarm_r', 2, 0.25, 1.1],
    ]),
  ]
  return glb({ source, binary: Buffer.concat(chunks) })
}

const words = (...values: number[]) => Buffer.from(new Uint32Array(values).buffer)

function splats(points: number[], radius: number, colour: number[]) {
  const count = points.length / 3
  const attributes: Record<string, number> = {}
  const buffers: Buffer[] = []
  const bufferViews = []
  const accessors = []
  let byteLength = 0
  const prefix = 'KHR_gaussian_splatting'
  for (const [name, values] of Object.entries({
    POSITION: points,
    ROTATION: [0, 0, 0, 1],
    SCALE: [radius, radius, radius],
    OPACITY: [0.94],
    SH_DEGREE_0_COEF_0: colour,
  })) {
    const positions = name === 'POSITION'
    const bytes = Buffer.from(
      new Float32Array(positions ? values : Array.from({ length: count }, () => values).flat()).buffer,
    )
    const bufferView = buffers.length
    attributes[positions ? name : prefix + ':' + name] = bufferView
    buffers.push(bytes)
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.length })
    byteLength += bytes.length
    accessors.push({
      bufferView,
      count,
      componentType: 5126,
      type: positions ? 'VEC3' : values.length === 1 ? 'SCALAR' : 'VEC' + values.length,
    })
  }
  const primitive = {
    mode: 0,
    attributes,
    extensions: { [prefix]: { kernel: 'ellipse', colorSpace: 'srgb_rec709_display' } },
  }
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0' },
      extensionsUsed: [prefix],
      extensionsRequired: [prefix],
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [primitive] }],
      buffers: [{ byteLength }],
      bufferViews,
      accessors,
    }),
  )
  const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])

  return Buffer.concat([
    words(0x46546c67, 2, 28 + padded.length + byteLength, padded.length, 0x4e4f534a),
    padded,
    words(byteLength, 0x004e4942),
    ...buffers,
  ])
}

function chime() {
  const rate = 16000
  const samples = rate / 4
  const wave = Buffer.alloc(44 + samples * 2)
  wave.write('RIFF')
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20) // PCM
  wave.writeUInt16LE(1, 22) // Mono
  wave.writeUInt32LE(rate, 24)
  wave.writeUInt32LE(rate * 2, 28)
  wave.writeUInt16LE(2, 32)
  wave.writeUInt16LE(16, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(samples * 2, 40)
  for (let index = 0; index < samples; index++) {
    const phase = (2 * Math.PI * 660 * index) / rate
    wave.writeInt16LE(Math.round(6000 * (1 - index / samples) * Math.sin(phase)), 44 + index * 2)
  }
  return wave
}

export function makeAssets(
  root = join(import.meta.dirname, 'public'),
  bake: typeof import('../3d/src/bake.ts').bakeModel3D,
) {
  mkdirSync(join(root, 'images'), { recursive: true })
  writeFileSync(
    join(root, 'images/pin.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <path fill="#ffcf66" stroke="#252039" stroke-width="2" d="M12 22C9 18 4 13 4 9a8 8 0 0 1 16 0c0 4-5 9-8 13Z"/>
  <circle cx="12" cy="9" r="3" fill="#252039"/>
</svg>
`,
  )
  const folder = join(root, 'models')
  mkdirSync(join(root, 'sounds'), { recursive: true })
  writeFileSync(join(root, 'sounds/checkpoint.wav'), chime())
  mkdirSync(folder, { recursive: true })
  const bytes = keeperModel()
  const baked = checked(bake('keeper.glb', bytes, { ...keeper.bake, names: { names: 'humanoid' } }))
  writeFileSync(join(folder, 'keeper.glb'), bytes)
  writeFileSync(join(folder, 'keeper.splat.glb'), baked)
  for (const name of ['oak', 'pine', 'sky']) {
    const points: number[] = []
    const sky = name === 'sky'
    for (let row = 0; row <= 24; row++) {
      const height = row / 24
      const angle = (height * Math.PI) / 2
      const width = sky
        ? 45 * Math.cos(angle)
        : row < 7
          ? 0.08
          : name === 'pine'
            ? 1.8 * (1 - height)
            : 1.35 * Math.sin(((row - 6) * Math.PI) / 18)
      for (let step = 0; step < (sky ? 72 : 22); step++) {
        const turn = (2 * Math.PI * step) / (sky ? 72 : 22) + (sky ? row * 2.4 : 0)
        points.push(width * Math.cos(turn), sky ? 45 * Math.sin(angle) : height * 4, width * Math.sin(turn))
      }
    }
    writeFileSync(
      join(folder, name + '.glb'),
      splats(
        points,
        sky ? 0.065 : 0.14,
        sky ? [1.7, 1.5, 1.2] : name === 'oak' ? [-1, 0.1, -0.15] : [-1.3, -0.25, -0.2],
      ),
    )
  }
}
if (import.meta.main) makeAssets(undefined, await loadBaker())
