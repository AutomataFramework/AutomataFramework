import { expect, test } from 'bun:test'
import { readBuiltScene3D, readGlb3D } from '@automataframework/3d/scene'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import { compileSectors3D, buildSurfaces3D, unwrapLightmaps3D, type SectorsPlan3D } from '../src/index.ts'

function shell() {
  const plan = structuredClone(example) as SectorsPlan3D
  const hall = plan.sectors[1]!
  hall.holes2D = [
    [
      [1, 7],
      [1, 8],
      [2, 8],
      [2, 7],
    ],
  ]
  hall.floorSlope2D = [0, 0.125]
  hall.ceilingSlope2D = [0, 0.25]
  plan.decals = [{ id: 'sign', on: 'hall-0', picture: 'exit', at2D: [1, 2], size2D: [1, 1], turn: 0.5 }]
  const result = compileSectors3D(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return buildSurfaces3D(result.value, ['north'])
}
test('RST-17 indexed shell preserves holes, slopes and both wall cuts through the built reader', () => {
  const { owners, shell: bytes } = shell()
  expect(bytes).toEqual(shell().shell)
  expect(readGlb3D('shell.glb', bytes).ok).toBe(false)
  const { meshes } = readBuiltScene3D(bytes)
  expect(meshes).toEqual(readBuiltScene3D(bytes).meshes)
  for (const side of ['floor', 'ceiling']) {
    const mesh = meshes.find((item) => item.owner === owners['hall-' + side])!
    const { positions, normals } = mesh
    let area = 0
    for (let index = 0; index < positions.length; index += 9) {
      const [x, y, z, u, , v, a, , b] = positions.slice(index, index + 9)
      area += Math.abs((u! - x!) * (b! - z!) - (a! - x!) * (v! - z!)) / 2
      expect(y).toBeDefined()
    }
    expect(Math.abs(area - 31)).toBeLessThan(1 / 65536)
    for (let index = 0; index < positions.length; index += 3) {
      expect(Array.from(mesh.uv.subarray((index / 3) * 2, (index / 3) * 2 + 2))).toEqual([
        positions[index]!,
        positions[index + 2]!,
      ])
      const distance = positions[index + 2]! - 6
      expect(positions[index + 1]).toBe(side === 'floor' ? distance / 8 : 4 + distance / 4)
      expect(Math.sign(normals[index + 1]!)).toBe(side === 'floor' ? 1 : -1)
    }
  }
  for (const id of ['yard-2', 'hall-0']) {
    const wall = meshes.filter((mesh) => mesh.owner === owners[id])
    expect(wall).toHaveLength(6)
    for (const { positions } of wall) {
      for (let index = 0; index < positions.length; index += 9) {
        const x = [positions[index]!, positions[index + 3]!, positions[index + 6]!]
        const y = [positions[index + 1]!, positions[index + 4]!, positions[index + 7]!]
        for (const [left, right, bottom, top] of [
          [1, 3, 0, 2],
          [4, 6, 1, 3],
        ] as const)
          expect(
            Math.max(...x) <= left || Math.min(...x) >= right || Math.min(...y) >= top || Math.max(...y) <= bottom,
          ).toBe(true)
      }
    }
  }
  for (const mesh of meshes) {
    expect(mesh.tangents.length).toBe(mesh.positions.length)
    expect(mesh.tangents.every(Number.isFinite)).toBe(true)
    expect(mesh.sky.every((value) => value === 255)).toBe(true)
    expect(mesh.bentNormals.every((value, index) => value === (index % 2 ? 127 : 0))).toBe(true)
    expect(mesh.lightmapUV.length).toBe(mesh.uv.length)
  }
  const count = meshes.reduce((sum, mesh) => sum + mesh.sky.length, 0)
  const light = { sky: new Uint8Array(count), bentNormals: new Int8Array(count * 2) }
  expect(readBuiltScene3D(bytes, { light }).meshes[0]!.sky[0]).toBe(0)
  expect(() => readBuiltScene3D(bytes, { light, anatomy: bytes })).toThrow(/Lighting/)
  expect(() => readBuiltScene3D(bytes.slice(0, -1))).toThrow()
})
test('RST-87 every chart has two clear texels on all sides and packs identically', () => {
  const { atlases } = shell()
  expect(atlases).toEqual(shell().atlases)
  expect(atlases.map((atlas) => atlas.density)).toEqual([16, 8])
  for (const { charts, size } of atlases) {
    for (const [index, { x, y, width, height, lightmapUV }] of charts.entries()) {
      expect(x + width).toBeLessThanOrEqual(size)
      expect(y + height).toBeLessThanOrEqual(size)
      lightmapUV.forEach((value, axis) => {
        const local = value * size - (axis % 2 ? y : x)
        expect(local).toBeGreaterThanOrEqual(2)
        expect(local).toBeLessThanOrEqual((axis % 2 ? height : width) - 2)
      })
      for (const other of charts.slice(index + 1))
        expect(
          other.x >= x + width || other.y >= y + height || other.x + other.width <= x || other.y + other.height <= y,
        ).toBe(true)
    }
  }
  const overflow = unwrapLightmaps3D(['b', 'a'].map((id) => ({ id, region: 'yard', uv: [0, 0, 150, 10] })))
  expect(overflow.notices).toHaveLength(1)
  expect(overflow.atlases[0]!.density).toBe(8)
  expect(overflow.atlases[0]!.charts.map((chart) => chart.id)).toEqual(['a', 'b'])
})

test('built meshes prefer primitive finish, accept material fallback and keep old files readable', () => {
  const { shell: bytes } = shell()
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true)
  const source = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)))
  const primitive = source.meshes[0].primitives[0]
  const entry = source.materials[primitive.material]
  function read() {
    const copy = bytes.slice()
    const data = new TextEncoder().encode(JSON.stringify(source))
    copy.fill(32, 20, 20 + length)
    copy.set(data, 20)
    return readBuiltScene3D(copy).meshes[0]!
  }
  primitive.extras.name = 'iron'
  primitive.extras.condition = 'worn'
  expect(read()).toMatchObject({ material: 'iron', condition: 'worn' })
  delete primitive.extras.name
  delete primitive.extras.condition
  entry.name = 'wood'
  entry.extras = { condition: 'pristine' }
  expect(read()).toMatchObject({ material: 'wood', condition: 'pristine' })
  delete primitive.material
  expect(read()).not.toHaveProperty('material')
  expect(read()).not.toHaveProperty('condition')
})

test('RST-17 adjacent columns, floors and ceilings share every opening vertex', () => {
  const { owners, shell: bytes } = shell()
  const { meshes } = readBuiltScene3D(bytes)
  const edges = new Set<string>()
  for (const mesh of meshes) {
    if (!['hall-0', 'hall-floor', 'hall-ceiling'].some((key) => mesh.owner === owners[key])) continue
    const p = mesh.positions
    for (let i = 0; i < p.length; i += 3) {
      const j = i % 9 === 6 ? i - 6 : i + 3
      if (p[i + 2] !== 6 || p[j + 2] !== 6) continue
      const a = [p[i], p[i + 1]],
        b = [p[j], p[j + 1]]
      edges.add([a, b].toSorted().join(':'))
    }
  }
  for (const [x, levels] of [
    [1, [0, 2, 4]],
    [3, [0, 2, 4]],
    [4, [0, 1, 3, 4]],
    [6, [0, 1, 3, 4]],
  ] as const) {
    for (const [index, y] of levels.slice(1).entries())
      expect(edges.has(x + ',' + levels[index] + ':' + x + ',' + y)).toBe(true)
    expect(edges.has(x + ',0:' + x + ',4')).toBe(false)
  }
  for (const y of [0, 4]) {
    const stops = [0, 1, 3, 4, 6, 8]
    for (const [index, x] of stops.slice(1).entries())
      expect(edges.has(stops[index] + ',' + y + ':' + x + ',' + y)).toBe(true)
    expect(edges.has('0,' + y + ':8,' + y)).toBe(false)
  }
})
