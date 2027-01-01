import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cross, distance3D, dot, length3D, normalize3D, subtract3D } from '../packages/core/src/numbers/vector-3d.ts'
import { readGlb } from '../packages/3d/src/scene.ts'
import { unwrapLightmaps } from '../packages/world-builder/src/surfaces/pack.ts'

const from3D = createRequire(new URL('../packages/3d/package.json', import.meta.url))
const { BufferGeometry, Float32BufferAttribute, Mesh } = from3D('three/webgpu')
const { unwrapUVs } = from3D('three/addons/utils/unwrapUVs.js')

const file = 'packages/examples-3d/physics/public/models/barrel/model.glb'
const model = readGlb(file, readFileSync(file))
if (!model.ok) throw Error(model.problems[0]!.message)
assert.equal(model.value.meshes.length, 1)
const { positions, indices } = model.value.meshes[0]!
const geometry = new BufferGeometry()
  .setAttribute('position', new Float32BufferAttribute(positions, 3))
  .setIndex(indices)
const mesh = new Mesh(geometry)
const points = indices.map((index) => ({
  x: positions[3 * index]!,
  y: positions[3 * index + 1]!,
  z: positions[3 * index + 2]!,
}))
const faces = Array.from({ length: points.length / 3 }, (_, face) => {
  const corners = points.slice(3 * face, 3 * face + 3)
  const normal = cross(subtract3D(corners[1]!, corners[0]!), subtract3D(corners[2]!, corners[0]!))
  return { corners, normal: normalize3D(normal), area: length3D(normal) / 2 }
})
const resolution = 2048
const padding = 2
const density = 16
type Layout = { uv: Float32Array; faceCharts: Int32Array }

function meshEdges() {
  const edges = new Map<string, { first: number; second: number; length: number }>()
  for (const [face, { corners }] of faces.entries()) {
    for (const [index, start] of corners.entries()) {
      const end = corners[(index + 1) % 3]!
      const key = [`${start.x},${start.y},${start.z}`, `${end.x},${end.y},${end.z}`].toSorted().join('/')
      const edge = edges.get(key)
      if (edge) {
        assert.equal(edge.second, -1, 'Non-manifold edge')
        edge.second = face
      } else edges.set(key, { first: face, second: -1, length: distance3D(start, end) })
    }
  }
  return edges.values()
}

function planarSpans() {
  const neighbours = faces.map((): number[] => [])
  for (const { first, second } of meshEdges()) {
    if (second === -1 || dot(faces[first]!.normal, faces[second]!.normal) < 1 - 1e-10) continue
    neighbours[first]!.push(second)
    neighbours[second]!.push(first)
  }
  const faceCharts = new Int32Array(faces.length).fill(-1)
  const spans = []
  for (const [seed, { corners, normal }] of faces.entries()) {
    if (faceCharts[seed] !== -1) continue
    const group = new Set([seed])
    for (const face of group) {
      faceCharts[face] = spans.length
      for (const neighbour of neighbours[face]!) group.add(neighbour)
    }
    const across = normalize3D(subtract3D(corners[1]!, corners[0]!))
    const up = cross(normal, across)
    const members = [...group]
    const uv = members.flatMap((face) => faces[face]!.corners.flatMap((point) => [dot(point, across), dot(point, up)]))
    spans.push({ id: String(spans.length), region: 'barrel', members, uv })
  }
  return { spans, faceCharts }
}

function baker(): Layout {
  const { spans, faceCharts } = planarSpans()
  const [atlas] = unwrapLightmaps(spans).atlases
  assert(atlas && atlas.size === resolution && atlas.density === density)
  const uv = new Float32Array(points.length * 2)
  for (const chart of atlas.charts) {
    spans[Number(chart.id)]!.members.forEach((face, index) => {
      uv.set(chart.lightmapUV.slice(index * 6, index * 6 + 6), face * 6)
    })
  }
  return { uv, faceCharts }
}

function threeUnwrap(): Layout {
  mesh.geometry = geometry
  const atlas = unwrapUVs(mesh, { resolution, padding, texelsPerUnit: density })
  assert(atlas && atlas.texelsPerUnit === density && atlas.warnings.excludedFaces === 0)
  const uv = mesh.geometry.toNonIndexed().getAttribute('uv1').array
  const faceCharts = atlas.meshes[0].faceCharts
  assert(uv instanceof Float32Array && faceCharts instanceof Int32Array)
  return { uv, faceCharts }
}

function measure({ uv, faceCharts }: Layout) {
  assert.equal(faceCharts.length, faces.length)
  assert.equal(uv.length, points.length * 2)
  assert(uv.every((value) => value >= 0 && value <= 1))
  let width = 0,
    height = 0
  for (let index = 0; index < uv.length; index += 2) {
    width = Math.max(width, Math.ceil(uv[index]! * resolution) + padding)
    height = Math.max(height, Math.ceil(uv[index + 1]! * resolution) + padding)
  }
  let targetPixels = 0,
    pixels = 0,
    error = 0,
    maxRelativeError = 0
  for (const [face, { area }] of faces.entries()) {
    const offset = face * 6
    const u = uv[offset]!,
      v = uv[offset + 1]!
    const determinant = (uv[offset + 2]! - u) * (uv[offset + 5]! - v) - (uv[offset + 4]! - u) * (uv[offset + 3]! - v)
    const actual = (Math.abs(determinant) * resolution ** 2) / 2
    const expected = area * density ** 2
    assert(actual > 0 && expected > 0 && faceCharts[face]! >= 0)
    targetPixels += expected
    pixels += actual
    const difference = Math.abs(actual - expected)
    error += difference
    maxRelativeError = Math.max(maxRelativeError, difference / expected)
  }
  let seamMetres = 0,
    openMetres = 0
  for (const { first, second, length } of meshEdges()) {
    if (second === -1) openMetres += length
    else if (faceCharts[first] !== faceCharts[second]) seamMetres += length
  }
  return {
    charts: new Set(faceCharts).size,
    stretchPercent: (100 * error) / targetPixels,
    maxStretchPercent: 100 * maxRelativeError,
    seamMetres,
    openMetres,
    packedPercent: (100 * pixels) / resolution ** 2,
    width,
    height,
    croppedPercent: (100 * pixels) / (width * height),
  }
}

function serialize({ uv, faceCharts }: Layout) {
  const bytes = Buffer.alloc(uv.byteLength + faceCharts.byteLength)
  uv.forEach((value, index) => bytes.writeFloatLE(value, index * 4))
  faceCharts.forEach((chart, face) => bytes.writeInt32LE(chart, uv.byteLength + face * 4))
  return bytes
}

const methods = [baker, threeUnwrap].map((run) => {
  const layout = run()
  return { run, metrics: measure(layout), bytes: serialize(layout), seconds: [] as number[] }
})
const warmups = 5
const samples = 21
for (let trial = 1; trial < warmups + samples; trial++) {
  for (const method of methods) {
    const start = performance.now()
    const layout = method.run()
    if (trial >= warmups) method.seconds.push((performance.now() - start) / 1000)
    assert(serialize(layout).equals(method.bytes))
  }
}
for (const { run, seconds, metrics, bytes } of methods) {
  const sorted = seconds.toSorted((left, right) => left - right)
  console.log(
    JSON.stringify({
      method: run.name,
      vertices: positions.length / 3,
      faces: faces.length,
      ...metrics,
      byteLength: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: process.argv.includes('--bytes') ? bytes.toString('base64') : undefined,
      seconds: { min: sorted[0], median: sorted[Math.floor(sorted.length / 2)], max: sorted.at(-1) },
    }),
  )
}
