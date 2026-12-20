import { glb, splatFile } from './glb.ts'
import { readGlb3D, readSkin3D } from '../../src/scene.ts'
import { crc32, deflateSync } from 'node:zlib'

function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}
function chunk(name: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}
function texture(size: number) {
  const stride = 1 + size * 3
  const pixels = Buffer.alloc(size * stride)
  for (let row = 0; row < 4; row++) {
    const line = pixels.subarray(((row * size) / 4) * stride, ((row * size) / 4 + 1) * stride)
    for (let column = 0; column < 4; column++)
      line.fill(
        Buffer.from([64 + column * 56, 64 + row * 56, 224 - row * 32]),
        1 + (column * size * 3) / 4,
        1 + ((column + 1) * size * 3) / 4,
      )
    pixels.fill(line, ((row * size) / 4) * stride, (((row + 1) * size) / 4) * stride)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', Buffer.concat([word(size), word(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
type Point = [number, number, number]
type Joint = { name: string; parent: number; position: Point }
function skeleton(full: boolean, heavy: boolean) {
  const bones: Joint[] = []
  function add(name: string, parent: number, position: Point = [0, 0, 0]) {
    return bones.push({ name, parent, position }) - 1
  }
  const root = heavy ? add('root', -1, [0, 1, 0]) : -1
  const hips = add('pelvis', root)
  let spine = add('spine_01', hips, [0, 1, 0])
  if (full) for (const name of ['spine_02', 'spine_03', 'spine_04', 'spine_05']) spine = add(name, spine, [0, 0.125, 0])
  let neck = spine
  if (full) for (const name of ['neck_01', 'neck_02']) neck = add(name, neck, [0, 0.125, 0])
  add('head', neck, [0, 1.5, 0])
  for (const side of ['l', 'r']) {
    const sign = side === 'l' ? -1 : 1
    const shoulder = full ? add('clavicle_' + side, spine, [sign * 0.25, 0, 0]) : spine
    const arm = add('upperarm_' + side, shoulder, [sign, 0.5, 0])
    const elbow = full ? add('lowerarm_' + side, arm, [sign, 0, 0]) : arm
    const hand = add('hand_' + side, elbow, [sign * (full ? 1 : 2), 0, 0])
    if (!full) continue
    for (const [index, finger] of ['thumb', 'index', 'middle', 'ring', 'pinky'].entries()) {
      let parent = finger === 'thumb' ? hand : add(finger + '_metacarpal_' + side, hand, [sign * 0.125, index / 8, 0])
      for (const segment of [1, 2, 3]) parent = add(finger + '_0' + segment + '_' + side, parent, [sign * 0.125, 0, 0])
    }
    const thigh = add('thigh_' + side, hips, [sign * 0.5, -0.5, 0])
    const calf = add('calf_' + side, thigh, [0, -1, 0])
    const foot = add('foot_' + side, calf, [0, -1, 0])
    add('ball_' + side, foot, [0, 0, 0.5])
  }
  const weighted = bones.length
  if (heavy) {
    add('ik_hand_r', root)
    for (let index = 0; index < 22; index++) add('twist_' + index, 1 + (index % (weighted - 1)))
  }
  return { bones, weighted }
}
function figure({ full = false, heavy = false, moving = false, mixamo = false } = {}) {
  const { bones, weighted } = skeleton(full, heavy)
  const pieces: Buffer[] = []
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = []
  const accessors: {
    bufferView: number
    type: string
    count: number
    componentType: number
    min?: number[]
    max?: number[]
  }[] = []
  let byteOffset = 0
  function append(data: Buffer) {
    const index = bufferViews.push({ buffer: 0, byteOffset, byteLength: data.length }) - 1
    const padding = Buffer.alloc((4 - (data.length % 4)) % 4)
    pieces.push(data, padding)
    byteOffset += data.length + padding.length
    return index
  }
  function add(type: string, count: number, values: number[], bytes = false) {
    const bufferView = append(bytes ? Buffer.from(values) : Buffer.from(new Float32Array(values).buffer))
    return accessors.push({ type, count, bufferView, componentType: bytes ? 5121 : 5126 }) - 1
  }
  const centres: Point[] = []
  const inverse: number[] = []
  const positions: number[] = [],
    coordinates: number[] = [],
    joints: number[] = [],
    weights: number[] = []
  function box(joint: number, centre: Point, size: Point, second = joint) {
    const faces = [
      [0, 4, 6, 2],
      [1, 3, 7, 5],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 2, 3, 1],
      [4, 5, 7, 6],
    ]
    for (const face of faces) {
      const texel = (positions.length / 18) % 16
      for (const index of [0, 1, 2, 0, 2, 3]) {
        const corner = face[index]!
        for (const [axis, value] of centre.entries())
          positions.push(value + ((corner & (1 << axis) ? 1 : -1) * size[axis]!) / 2)
        coordinates.push(((texel % 4) + 0.5) / 4, (Math.floor(texel / 4) + 0.5) / 4)
        joints.push(joint, second, 0, 0)
        const blend = second !== joint && corner & 2 ? 0.75 : 0
        weights.push(1 - blend, blend, 0, 0)
      }
    }
  }
  for (const [index, { parent, position, name }] of bones.entries()) {
    const origin = centres[parent] ?? [0, 0, 0]
    const centre = position.map((value, axis) => origin[axis]! + value / 2) as Point
    centres.push(centre)
    const [x, y, z] = centre
    inverse.push(2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, -2 * x, -2 * y, -2 * z, 1)
    if (name === 'root' || index >= weighted) continue
    if (full) box(index, centre, [0.05, 0.05, 0.05])
    else if (name === 'pelvis') box(index, [x, y + 0.375, z], [1, 1.25, 0.5], index + 1)
    else if (name === 'head') box(index, centre, [0.5, 0.5, 0.5])
    else if (name.startsWith('upperarm')) box(index, [x * 2, y, z], [1, 0.25, 0.25])
    else if (name.startsWith('hand')) box(index, centre, [0.375, 0.375, 0.375])
  }
  const count = positions.length / 3
  const attributes: Record<string, number> = {
    POSITION: add('VEC3', count, positions),
    TEXCOORD_0: add('VEC2', count, coordinates),
    JOINTS_0: add('VEC4', count, joints, true),
    WEIGHTS_0: add('VEC4', count, weights),
  }
  const axes = [0, 1, 2].map((axis) => positions.filter((_, index) => index % 3 === axis))
  accessors[0]!.min = axes.map((values) => Math.min(...values))
  accessors[0]!.max = axes.map((values) => Math.max(...values))
  const skins = [
    { joints: bones.map((_, index) => index + 2), inverseBindMatrices: add('MAT4', bones.length, inverse) },
  ]
  const children = (parent: number) => bones.flatMap((bone, index) => (bone.parent === parent ? [index + 2] : []))
  const aliases = ['mixamorig1:Hips', 'Spine', 'Head', 'LeftArm', 'LeftHand', 'RightArm', 'RightHand']
  const nodes = [
    { mesh: 0, skin: 0 },
    { name: 'Armature', scale: [0.5, 0.5, 0.5], children: children(-1) },
    ...bones.map(({ name, position }, index) => ({
      name: mixamo ? aliases[index] : name,
      translation: position,
      ...(children(index).length ? { children: children(index) } : {}),
    })),
  ]
  function clip(name: string) {
    const channels: { sampler: number; target: { node: number; path: string } }[] = []
    const samplers: { input: number; output: number; interpolation: string }[] = []
    function track(bone: string, path: string, times: number[], values: number[], interpolation = 'LINEAR') {
      const node = bones.findIndex((joint) => joint.name === bone) + 2
      channels.push({ sampler: samplers.length, target: { node, path } })
      const input = add('SCALAR', times.length, times)
      accessors[input]!.min = [times[0]!]
      accessors[input]!.max = [times.at(-1)!]
      samplers.push({ input, output: add(path === 'rotation' ? 'VEC4' : 'VEC3', times.length, values), interpolation })
    }
    if (name === 'Wave') {
      track('upperarm_r', 'rotation', [0, 0.5, 1], [0, 0, 0, 1, -0.5, -0.5, -0.5, -0.5, 0, 0, 0, 1])
      track('pelvis', 'scale', [0, 0.5, 1], [1, 1, 1, 1, 1.125, 1, 1, 1, 1])
      track('head', 'translation', [0.25, 0.5, 0.75], [0, 1.5, 0, 0, 2, 0, 0, 1.5, 0], 'STEP')
      if (heavy) {
        track('ik_hand_r', 'translation', [0, 1], [0, 0, 0, 1, 0, 0])
        track('root', 'translation', [0, 1], [0, 1, 0, 0, moving ? 2 : 1, 0])
      }
    } else track('head', 'rotation', [0, 0.25, 0.5], [0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1])
    return { name, channels, samplers }
  }
  const animations = full ? [clip('Wave')] : [clip('Wave'), clip('Nod')]
  const images = [{ bufferView: append(texture(full ? 1024 : heavy ? 4096 : 4)), mimeType: 'image/png' }]
  const binary = Buffer.concat(pieces)
  const source = {
    asset: { version: '2.0', ...(heavy && !full ? { copyright: 'Fixture' } : {}) },
    buffers: [{ byteLength: binary.length }],
    bufferViews,
    accessors,
    nodes,
    scenes: [{ nodes: [0, 1] }],
    scene: 0,
    skins,
    animations,
    images,
    textures: [{ source: 0 }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    meshes: [{ primitives: [{ attributes, material: 0 }] }],
  }
  return { source, binary }
}
export const bendy = () => figure()
export const bendyMixamo = () => figure({ mixamo: true })
export const bendyHeavy = () => figure({ heavy: true })
export const bendyHeavyMoving = () => figure({ heavy: true, moving: true })
export const bendyFull = () => figure({ full: true })
export const bendyFull87 = () => figure({ full: true, heavy: true })

export function checked<Value>(result: import('@automataframework/core').Result<Value>) {
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.value
}

export function bendySplats() {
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
