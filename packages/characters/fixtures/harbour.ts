import { bounds, packGlb } from '@automataframework/3d/bake'
import { humanJoints } from '@automataframework/3d/scene'
import { automataBase } from '@automataframework/base-figures'
import { readFileSync } from 'node:fs'
import { defaultTemplate, type BaseFigureTemplate } from '@automataframework/characters/author'

const source = automataBase[1]
const template = defaultTemplate(source.id)
const bytes = readFileSync(new URL('../../base-figures/' + source.asset.path, import.meta.url))

export function modelParts(input = bytes) {
  const end = 20 + input.readUInt32LE(12)
  const data = JSON.parse(input.toString('utf8', 20, end))
  const binary = Buffer.from(input.subarray(end + 8))
  const primitive = data.meshes[0].primitives[0]
  const position = data.accessors[primitive.attributes.POSITION]
  const offset = data.bufferViews[position.bufferView].byteOffset + (position.byteOffset ?? 0)
  const points = new Float32Array(binary.buffer, binary.byteOffset + offset, position.count * 3)
  return { data, binary, position, points, indices: data.accessors[primitive.indices] }
}

export function harbourModel(input = bytes) {
  const { data, binary, position, points } = modelParts(input)
  for (let i = 0; i < points.length; i += 3) {
    const torso = points[i + 1]! > 0.8 && points[i + 1]! < 1.32
    points[i + 2] = points[i + 2]! * (torso ? 1.12 : 1.04)
  }
  Object.assign(position, bounds(points))
  data.nodes.find((node: { name: string }) => node.name === 'head').name = 'crown'
  return packGlb(data, binary)
}

export function harbour() {
  const body = harbourModel()
  const third: BaseFigureTemplate = {
    format: 1,
    id: 'harbour',
    kind: 'baseFigureTemplate3D',
    label: 'Harbour',
    archetype: 'custom',
    model: 'harbour-body',
    defaultHeightCentimetres: 164,
    source: template.source,
    boneMap: { ...humanJoints, head: 'crown' },
  }
  return { third, body, splat: source.splat }
}
