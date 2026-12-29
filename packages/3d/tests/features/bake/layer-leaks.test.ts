import { expect, test } from 'bun:test'
import { leakLimit, leakProblems, findLayerLeaks, writeStaticSplats, packGlb, bakeModel } from '../../../src/bake.ts'
import { directions, view, type Surface } from '../../../src/check-poses/views.ts'
import { drawTriangles } from '../../../src/layer-raster/raster.ts'
import { drawSplats, ink } from '../../../src/layer-raster/cover.ts'
import { readGlb } from '../../../src/models/model.ts'
import { checked } from '../../lib/figure-fixture.ts'
import { crate, glb } from '../../lib/glb.ts'
import { options } from './fixture.ts'

function sphere(): Surface {
  const points: number[] = [],
    indices: number[] = []
  for (let row = 0; row <= 8; row++) {
    const latitude = ((row - 4) * Math.PI) / 8
    for (let column = 0; column <= 16; column++) {
      const angle = (column * Math.PI) / 8
      points.push(Math.cos(latitude) * Math.sin(angle), Math.sin(latitude), Math.cos(latitude) * Math.cos(angle))
      const corner = row * 17 + column
      if (column < 16 && row < 8) indices.push(corner, corner + 1, corner + 17, corner + 1, corner + 18, corner + 17)
    }
  }
  return { positions: Float64Array.from(points), indices, layer: 0 }
}

test('a cube, sphere and single splat match the CPU reference table', () => {
  const cube = checked(readGlb('cube', glb())).meshes.map(({ positions, indices }) => ({
    positions: Float64Array.from(positions),
    indices,
    layer: 0,
  }))
  const frame = view(cube, directions[0]!, { width: 9, height: 9 })
  function raster(parts: Surface[]) {
    const depth = new Float64Array(81).fill(-Infinity)
    for (const part of parts) drawTriangles(part, frame, depth)
    return depth
  }
  const [cover] = drawSplats(
    {
      positions: new Float64Array(3),
      axes: new Float64Array([0.25, 0, 0, 0, 0.25, 0, 0, 0, 0.25]),
      layers: new Uint16Array(1),
      opacity: new Float32Array([1]),
      radius: new Float64Array([0.52]),
    },
    frame,
    1,
  )
  const table = [raster(cube), raster([sphere()]), cover!].map((pixels, index) => {
    const rows = Array.from(
      { length: 9 },
      (_, row) =>
        Array.from(pixels.slice(row * 9, row * 9 + 9)).filter((v) => (index === 2 ? v > 0 : Number.isFinite(v))).length,
    )
    return [rows, pixels[40], Math.round(pixels[41]! * 1000)]
  })
  expect(table).toEqual([
    [[0, 7, 7, 7, 7, 7, 7, 7, 0], 0, 0],
    [[0, 3, 5, 7, 7, 7, 5, 3, 0], 1, 943],
    [[0, 0, 0, 1, 3, 1, 0, 0, 0], 1, 606],
  ])
  expect(new Set(directions.map((direction) => direction.name)).size).toBe(14)
})

function dressed(halfSize = 0, depth = 0.01, mask = 3, exit?: number, offset = 0, extra?: 'plug' | 'patch') {
  const positions: number[][] = [[], []]
  function panel(part: number, left: number, right: number, bottom: number, top: number, z = part * depth) {
    positions[part]!.push(
      left,
      bottom,
      z,
      right,
      bottom,
      z,
      right,
      top,
      z,
      left,
      bottom,
      z,
      right,
      top,
      z,
      left,
      top,
      z,
    )
  }
  panel(0, -1, 1, -1 + offset, 1 + offset)
  if (extra === 'plug') panel(0, -0.1, 0.1, -0.1, 0.1, 0.06)
  if (extra === 'patch') panel(1, -0.75, -0.5, -1, -0.8)
  if (exit !== undefined) panel(0, 1, -1, -1, 1, exit)
  if (halfSize) {
    panel(1, -1, 1, -1, -halfSize)
    panel(1, -1, 1, halfSize, 1)
    panel(1, -1, -halfSize, -halfSize, halfSize)
    panel(1, halfSize, 1, -halfSize, halfSize)
  } else panel(1, -1, 1, -1, 1)
  const binary = Buffer.from(Float32Array.from(positions.flat()).buffer)
  const primitives = ['body', 'coat'].map((automataSlot, automataLayer) => ({
    material: 0,
    extras: { automataSlot, automataLayer },
    attributes: { POSITION: automataLayer },
  }))
  return packGlb(
    {
      asset: { version: '2.0' },
      buffers: [{ byteLength: binary.length }],
      extras: { automataLayerMask: mask },
      materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }],
      bufferViews: positions.map((part, i) => ({
        buffer: 0,
        byteLength: part.length * 4,
        byteOffset: i * positions[0]!.length * 4,
      })),
      accessors: positions.map((part, i) => ({
        componentType: 5126,
        type: 'VEC3',
        count: part.length / 3,
        bufferView: i,
      })),
      meshes: [{ primitives }],
    },
    binary,
  )
}
const picture = { width: 34, height: 34, poses: ['rest'] }

test('a hole in a white coat reveals a white body while an intact coat passes', () => {
  expect(findLayerLeaks(dressed(), undefined, picture)).toEqual([])
  const holes = findLayerLeaks(dressed(0.25), undefined, picture)
  expect(holes).toContainEqual(
    expect.objectContaining({
      pose: 'rest',
      direction: 'front',
      inner: 'body',
      outer: 'coat',
      pixels: 64,
      source: 'mesh',
      position3D: expect.objectContaining({ z: 0 }),
    }),
  )
  expect(findLayerLeaks(dressed(0.25), undefined, picture)).toEqual(holes)
  expect(findLayerLeaks(dressed(0.25, 0.01, 1), undefined, picture)).toEqual([])
})

const front = (depth: number, width: number) =>
  findLayerLeaks(dressed(0, depth), undefined, { width, height: width }).filter((leak) => leak.direction === 'front')
test('the outer edge and four centimetres bound a leak even at low resolution', () => {
  expect(front(-0.041, 34)).toEqual([])
  expect(front(-0.04, 6)).toMatchObject([{ pixels: 4 }])
  expect(front(-0.04, 5)).toMatchObject([{ pixels: 1 }])
})

test('a small hole in the coat produces a diagnostic at every report size', () => {
  const mesh = dressed(0.015)
  for (const width of [256, 128, 64]) {
    const size = { width, height: 2 * width }
    const leaks = findLayerLeaks(mesh, undefined, size)
    expect(leaks).toContainEqual(expect.objectContaining({ pixels: (width / 64) ** 2, source: 'mesh' }))
    expect(leakProblems('coat.glb', leaks, size)).toContainEqual(
      expect.objectContaining({ message: expect.stringContaining('"body" shows through "coat"') }),
    )
  }
})

test('a foreground limb must exit clear of the outer face to occlude it', () => {
  for (const [exit, penetrating] of [
    [-0.01, false],
    [-0.029, true],
    [-0.035, true],
  ] as const) {
    const leaks = findLayerLeaks(dressed(0, -0.03, 3, exit), undefined, picture)
    expect(leaks.some(({ direction }) => direction === 'front')).toBe(penetrating)
  }
})

function cloud(withCoat: boolean, innerDepth = 0) {
  const positions: number[] = [],
    regions: number[] = []
  for (const layer of withCoat ? [0, 1] : [0])
    for (let x = -18; x <= 18; x++)
      for (let y = -18; y <= 18; y++) {
        positions.push(x / 16, y / 16, layer ? 0.01 : innerDepth)
        regions.push(layer ? 17 : 1)
      }
  return writeStaticSplats({
    positions: Float32Array.from(positions),
    regions: Uint8Array.from(regions),
    scales: new Float32Array(positions.length).fill(0.064),
    colours: new Float32Array(positions.length),
    opacity: new Float32Array(regions.length).fill(1),
    rotations: Float32Array.from(regions.flatMap(() => [0, 0, 0, 1])),
  })
}

function hinged(mesh: Uint8Array, joint: string, binding: 'shared' | 'stationary' | 'unskinned' | 'patch' = 'shared') {
  const file = Buffer.from(mesh)
  const end = 20 + file.readUInt32LE(12)
  const source = JSON.parse(file.toString('utf8', 20, end))
  let binary = file.subarray(end + 8)
  source.nodes = [{ mesh: 0, skin: 0 }, { name: joint }, { name: 'stationary' }]
  source.skins = [{ joints: [1, 2] }]
  for (const [part, { attributes }] of source.meshes[0].primitives.entries()) {
    if (part && binding === 'unskinned') continue
    const count = source.accessors[attributes.POSITION].count
    const attach = (values: Uint8Array, componentType: number) => {
      const bufferView =
        source.bufferViews.push({ buffer: 0, byteOffset: binary.length, byteLength: values.length }) - 1
      binary = Buffer.concat([binary, values])
      return source.accessors.push({ type: 'VEC4', bufferView, componentType, count }) - 1
    }
    const joints = new Uint8Array(4 * count)
    if (part && binding === 'stationary') joints.fill(1)
    if (part && binding === 'patch') joints.fill(1, 6 * 4)
    attributes.JOINTS_0 = attach(joints, 5121)
    const weights = Float32Array.from({ length: 4 * count }, (_, index) => (index % 4 ? 0 : 1))
    attributes.WEIGHTS_0 = attach(new Uint8Array(weights.buffer), 5126)
  }
  source.buffers[0].byteLength = binary.length
  return packGlb(source, binary)
}

test('A-17d same-colour holes and absent outer splats remain visible through a bend', () => {
  const poses = ['rest', 'spine.z.most']
  const config = { ...picture, poses }
  const holes = findLayerLeaks(hinged(dressed(0.25), 'spine_01'), undefined, config)
  const missing = findLayerLeaks(hinged(dressed(), 'spine_01'), cloud(false), config)
  for (const pose of poses) {
    expect(holes).toContainEqual(expect.objectContaining({ pose, source: 'mesh', direction: 'front' }))
    expect(missing).toContainEqual(expect.objectContaining({ pose, source: 'splats', direction: 'front' }))
  }
})

test('a disjoint limb crossing a stationary panel during a single bend is not a layer leak', () => {
  const pose = 'spine.z.most'
  const overlap = (offset: number) =>
    findLayerLeaks(hinged(dressed(0, -0.01, 3, undefined, offset), 'spine_01', 'stationary'), undefined, {
      ...picture,
      poses: [pose],
    }).filter(({ direction }) => direction === 'front')
  expect(overlap(1.95).length).toBeGreaterThan(0)
  expect(overlap(2.05)).toEqual([])
})

test('a distant patch on the moving joint does not associate a stationary face with the limb', () => {
  const mesh = hinged(dressed(0, -0.01, 3, undefined, 2.05, 'patch'), 'spine_01', 'patch')
  const leaks = findLayerLeaks(mesh, undefined, { ...picture, poses: ['spine.z.most'] })
  expect(leaks.filter(({ direction }) => direction === 'front')).toEqual([])
})

const frontHoles = (plug?: 'plug') =>
  findLayerLeaks(dressed(0.25, 0.01, 3, undefined, 0, plug), undefined, picture).filter(
    ({ direction }) => direction === 'front',
  )

test('a limb emerging through an opening leaves the rim clear while a cut-out exposes the lining', () => {
  expect(frontHoles()).toMatchObject([{ pixels: 64 }])
  expect(frontHoles('plug')).toEqual([])
})

test('a panel missing its skin cannot produce a clean bend report', () => {
  const mesh = hinged(dressed(), 'spine_01', 'unskinned')
  expect(() => findLayerLeaks(mesh, undefined, { ...picture, poses: ['spine.x.most'] })).toThrow(
    'needs joints and weights',
  )
})

test('a stationary panel still exposes a surface it covered before bending', () => {
  const mesh = hinged(dressed(), 'spine_01', 'stationary')
  expect(findLayerLeaks(mesh, undefined, picture)).toEqual([])
  const poses = ['spine.x.most']
  expect(findLayerLeaks(mesh, undefined, { ...picture, poses })).toContainEqual(
    expect.objectContaining({ pose: poses[0], direction: 'front', source: 'mesh' }),
  )
})

for (const [joint, pose] of [
  ['calf_l', 'leftLowerLeg.z.most'],
  ['clavicle_l', 'leftShoulder.z.most'],
  ['spine_01', 'spine.z.most'],
] as const)
  test('a penetration sharing the moving joint stays visible in ' + pose, () => {
    const leaks = findLayerLeaks(hinged(dressed(0, -0.01), joint), undefined, { ...picture, poses: [pose] })
    expect(leaks).toContainEqual(expect.objectContaining({ pose, source: 'mesh', direction: 'front' }))
  })

test('an explicit layer rank takes precedence over the visibility bit', () => {
  const mesh = Buffer.from(dressed())
  const end = 20 + mesh.readUInt32LE(12)
  const model = JSON.parse(mesh.toString('utf8', 20, end))
  const [shirt, coat] = model.meshes[0].primitives
  shirt.extras = { automataLayer: 2, automataSlot: 'shirt', automataLayerOrder: 500 }
  coat.extras.automataLayerOrder = 0
  model.extras.automataLayerMask = 6
  const changed = packGlb(model, mesh.subarray(end + 8))
  expect(findLayerLeaks(changed, undefined, picture)).toContainEqual(
    expect.objectContaining({
      inner: 'coat',
      outer: 'shirt',
      direction: 'front',
      pixels: 900,
    }),
  )
})

function spill(depth: number, cloth: number, exit: number) {
  const frame = view([sphere()], directions[0]!, { width: 9, height: 9 })
  const centre = 4 * frame.width + 4
  const target = centre + 1
  const expected = new Uint16Array(81)
  expected[target] = 1
  const sample = {
    positions: Float64Array.of(0, 0, 0.02),
    axes: new Float64Array(9),
    layers: Uint16Array.of(0),
    opacity: Float32Array.of(1),
    radius: Float64Array.of(0),
  }

  const depths = [new Float64Array(81), new Float64Array(81)]
  const exits = [new Float64Array(81), new Float64Array(81)]
  depths[0]![centre] = depth
  depths[1]![centre] = cloth
  exits[0]![centre] = exit
  const gate = { faces: [], expected, depths, exits, layers: [{ order: 0 }, { order: 1 }], tolerance: 0.04 }
  return drawSplats(sample, frame, 2, expected, undefined, false, gate)[0]![target]
}

test('a distant outer surface at the splat centre cannot turn foreground spill into a leak', () => {
  expect(spill(0.02, -0.03, -Infinity)).toBe(0)
})

test('a foreground splat can only spill onto adjacent cloth while its source touches that cloth', () => {
  expect(spill(0.02, -Infinity, -Infinity)).toBe(0)
  expect(spill(0.02, 0, 0.0021)).toBe(0)
  expect(spill(0.02, 0, 0.002)).toBeGreaterThan(0)
  expect(spill(0, -Infinity, -Infinity)).toBeGreaterThan(0)
})

test('foreground splats stop occluding the report beyond the four centimetre contact range', () => {
  const mesh = dressed()
  const frontLeaks = (depth: number) =>
    findLayerLeaks(mesh, cloud(true, depth), picture).filter((leak) => leak.direction === 'front')
  expect(frontLeaks(0.051)).toEqual([])
  expect(frontLeaks(0.049)).toMatchObject([{ pixels: 900, source: 'splats', inner: 'body' }])
})

test('removing coat splats exposes the inner layer only in the splat report', () => {
  const mesh = dressed()
  expect(findLayerLeaks(mesh, cloud(true), picture)).toEqual([])
  const leaks = findLayerLeaks(mesh, cloud(false), picture)
  expect(leaks).toContainEqual(
    expect.objectContaining({ direction: 'front', inner: 'body', outer: 'coat', pixels: 900, source: 'splats' }),
  )
  expect(leaks.every((leak) => leak.source === 'splats')).toBe(true)
})

test('cover accumulates by region in depth order, even when the body is stored first', () => {
  const mesh = dressed()
  function visible(opacity: number) {
    const splats = writeStaticSplats({
      positions: Float32Array.of(0, 0, 0, 0, 0, 0.01, 0, 0, 0.02),
      regions: Uint8Array.of(1, 17, 17),
      scales: new Float32Array(9).fill(10),
      colours: new Float32Array(9),
      opacity: Float32Array.of(1, opacity, opacity),
      rotations: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1),
    })
    return findLayerLeaks(mesh, splats, picture).filter((leak) => leak.direction === 'front')
  }
  expect(visible(0.25)).toMatchObject([{ inner: 'body', outer: 'coat', source: 'splats', pixels: 900 }])
  expect(visible(0.4)).toEqual([])
})

test('the diagnostic threshold scales with picture area, including the exact limit', () => {
  const [leak] = findLayerLeaks(dressed(0.25), undefined, picture)
  expect(leakLimit).toBe(4)
  for (const width of [128, 256, 512]) {
    const pixels = (width / 128) ** 2
    const problems = leakProblems(
      'layer.glb',
      [
        { ...leak!, pixels: pixels - 1 },
        { ...leak!, pixels },
      ],
      { width, height: 2 * width },
    )
    expect(problems).toHaveLength(1)
    expect(problems[0]?.file).toBe('layer.glb')
  }
})

test('same-colour holes and removed outer splats both produce repair instructions', () => {
  const missing = findLayerLeaks(dressed(), cloud(false), picture)
  const holes = findLayerLeaks(dressed(0.25), undefined, picture)
  for (const leaks of [holes, missing]) {
    const problems = leakProblems('coat.glb', leaks, picture)
    expect(problems.length).toBeGreaterThan(0)
    expect(problems).toContainEqual(
      expect.objectContaining({
        message: expect.stringMatching(
          /rest from front, "body" shows through "coat" at \(-?\d+\.\d{3}, -?\d+\.\d{3}, 0\.0(?:00|10)\) metres/,
        ),
        fix: 'Raise the layer of "coat", or move it clear of "body" at this place.',
      }),
    )
  }
  expect(leakProblems('coat.glb', findLayerLeaks(dressed(), cloud(true), picture), picture)).toEqual([])
})

test('a mesh leak does not block a splat bake', () => {
  const mesh = dressed(0.25)
  const result = bakeModel('coat.glb', mesh, options)
  expect(result.ok).toBe(true)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const expected = findLayerLeaks(mesh, result.value, { width: 'auto' })
  mesh.fill(0)
  result.value.fill(0)
  expect(result.layerReportError).toBeUndefined()
  const leaks = result.layerLeaks
  expect(leaks).toEqual(expected)
  expect(result.layerLeaks).toBe(leaks)
  expect(result.layerLeaks).toContainEqual(expect.objectContaining({ source: 'mesh', outer: 'coat' }))
})

test('a rig outside the pose reader limits still bakes and explains the missing report', () => {
  const figure = crate(true)
  Object.assign(figure.source.meshes[0]!.primitives[0]!, { extras: { automataLayer: 1 } })
  Object.assign(figure.source.nodes[1]!, { name: 'pelvis', scale: [0, 1, 1] })
  const result = bakeModel('singular.glb', glb(figure), options)
  expect(result.ok).toBe(true)
  expect(result.layerReportError).toContain('singular transform')
})

test('splat culling preserves coverage across word and picture edges', () => {
  const cube = checked(readGlb('cube', glb())).meshes.map(({ positions, indices }) => ({
    positions: Float64Array.from(positions),
    indices,
    layer: 0,
  }))
  const frame = view(cube, directions[0]!, { width: 65, height: 65 })
  const points = Array.from({ length: 71 }, (_, i) => (i - 35) / frame.scale)
  const mask = Uint16Array.from({ length: 65 * 65 }, (_, i) => (i % 5 === 0 ? 0 : 1))
  const pointsToDraw = {
    positions: Float64Array.from(points.flatMap((x, i) => [x, x, i % 3])),
    axes: Float64Array.from(points.flatMap(() => [0.08, 0, 0, 0, 0.08, 0, 0, 0, 0.08])),
    layers: Uint16Array.from(points, (_, i) => i % 2),
    opacity: Float32Array.from(points, (_, i) => (i % 3 ? 1 : 0.4)),
    radius: new Float64Array(points.length).fill(0.17),
  }
  const reference = drawSplats(
    { ...pointsToDraw, radius: new Float64Array(points.length).fill(Infinity) },
    frame,
    2,
    mask,
  )
  expect(reference[0]!.some(Boolean)).toBe(true)
  expect(drawSplats(pointsToDraw, frame, 2, mask)).toEqual(reference)
})

test('opposing views preserve tied splat order and round half-depth bins independently', () => {
  const surface = sphere()
  const forward = view([surface], directions[0]!, { width: 33, height: 33 })
  const back = view([surface], directions[1]!, forward)
  for (const depths of [
    [0, 0, 0],
    [-1, 1e-8, 1, 0],
  ]) {
    const count = depths.length
    const splats = {
      positions: Float64Array.from(depths.flatMap((z) => [0, 0, z])),
      axes: new Float64Array(count * 9),
      layers: Uint16Array.from(depths, (_, index) => index),
      opacity: new Float32Array(count).fill(0.3),
      radius: new Float64Array(count),
    }
    const paint = ink(forward, count, count)
    drawSplats(splats, forward, count, undefined, paint)
    const paired = drawSplats(splats, back, count, undefined, paint, true)
    expect(paired).toEqual(drawSplats(splats, back, count))
    expect(paired[0]![16 * 33 + 16]).toBeGreaterThan(0)
  }
})

test('the paired raster rounds half-subpixels independently on the reflected edge', () => {
  const positions = Float64Array.of(-1, -1, 0, 1, 1, 0, 257 / 2048, 1, 0, 257 / 2048, -1, 0)
  const surface = { positions, indices: [3, 2, 1], layer: 0 }
  const forward = view([surface], directions[0]!, { width: 10, height: 10 })
  const back = view([surface], directions[1]!, forward)
  const depth = () => new Float64Array(forward.width * forward.height).fill(-Infinity)
  const paired = depth(),
    single = depth()
  drawTriangles(surface, forward, depth(), paired)
  drawTriangles(surface, back, single)
  expect(single.some(Number.isFinite)).toBe(true)
  expect(paired).toEqual(single)
})
