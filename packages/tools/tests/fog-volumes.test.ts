import { expect, test } from 'bun:test'
import { volumeProblems } from '../src/check-content/render/volumes.ts'

for (const kind of ['scene3D', 'prefab3D'])
  for (const shape of ['sphere', 'cone', 'box'])
    for (const x of [1, 2])
      test(`${kind} checks a ${shape} with X scale ${x}`, async () => {
        const source = file(
          { id: 'room', objects: [{ id: 'fog', scale3D: { x, y: 1, z: 1 }, components: { fogVolume3D: { shape } } }] },
          kind,
        )
        const problems = await volumeProblems(process.cwd(), [source])
        if (shape === 'box' || x === 1) expect(problems).toEqual([])
        else expect(problems).toEqual(uneven(source, 'scale3D', shape))
      })

const stretch = { x: 2, y: 1, z: 1 }
const fog = (shape: string) => ({ id: 'fog', components: { fogVolume3D: { shape } } })
function file(value: { id: string; objects: unknown[]; prefabs?: object }, kind = 'scene3D') {
  return { kind, value, text: JSON.stringify(value, null, 2), path: value.id + '.json' }
}
function uneven(source: ReturnType<typeof file>, field: string, shape: string) {
  const line = source.text.split('\n').findIndex((row) => row.includes('"' + field + '":')) + 1
  expect(line).toBeGreaterThan(1)
  return [
    {
      file: source.path,
      line,
      message: 'Fog volume scales a ' + shape + ' unevenly.',
      fix: 'Use the same scale on all three axes.',
    },
  ]
}

test('a sphere inherits scale through a parent chain, including reciprocal child scale', async () => {
  const sphere = { ...fog('sphere'), parent: 'lamp' }
  const parents = [
    { id: 'lamp', parent: 'wall' },
    { id: 'wall', scale3D: stretch },
  ]
  const scene = file({ id: 'room', objects: [sphere, ...parents] })
  expect(await volumeProblems(process.cwd(), [scene])).toEqual(uneven(scene, 'scale3D', 'sphere'))
  const cancelled = { ...sphere, scale3D: { ...stretch, x: 0.5 } }
  expect(await volumeProblems(process.cwd(), [file({ id: 'room', objects: [cancelled, ...parents] })])).toEqual([])
})

test('instance scale reaches an external cone without overrides', async () => {
  const lantern = file({ id: 'lantern', objects: [fog('cone')] }, 'prefab3D')
  const scene = file({ id: 'room', objects: [{ id: 'lamp', prefab: 'lantern', scale3D: stretch }] })
  expect(await volumeProblems(process.cwd(), [scene, lantern])).toEqual(uneven(scene, 'scale3D', 'cone'))
})

test('a nested override scales the sphere inside an inline prefab', async () => {
  const scene = file({
    id: 'room',
    objects: [{ id: 'lamp', prefab: 'lantern', overrides: { 'sub/fog': { scale3D: { x: 2 } } } }],
    prefabs: { lantern: { objects: [{ id: 'sub', prefab: 'bulb' }] }, bulb: { objects: [fog('sphere')] } },
  })
  expect(await volumeProblems(process.cwd(), [scene])).toEqual(uneven(scene, 'scale3D', 'sphere'))
})

test('a shape override on a stretched box points to the overriding fog component', async () => {
  const lantern = file({ id: 'lantern', objects: [{ ...fog('box'), scale3D: stretch }] }, 'prefab3D')
  const scene = file({
    id: 'room',
    objects: [{ id: 'lamp', prefab: 'lantern', overrides: { fog: { components: fog('cone').components } } }],
  })
  expect(await volumeProblems(process.cwd(), [scene, lantern])).toEqual(uneven(scene, 'fogVolume3D', 'cone'))
})

test('a rotated child cancels the scale on the corresponding world axis', async () => {
  const scene = file({
    id: 'room',
    objects: [
      { id: 'lamp', scale3D: stretch },
      {
        ...fog('cone'),
        parent: 'lamp',
        rotation3D: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
        scale3D: { x: 1, y: 0.5, z: 1 },
      },
    ],
  })
  expect(await volumeProblems(process.cwd(), [scene])).toEqual([])
})

test('a nested external instance inherits its outer scale and accepts a cancelling override', async () => {
  const bulb = file({ id: 'bulb', objects: [fog('cone')] }, 'prefab3D')
  const lantern = file({ id: 'lantern', objects: [{ id: 'sub', prefab: 'bulb' }] }, 'prefab3D')
  const lamp = { id: 'lamp', prefab: 'lantern', scale3D: stretch }
  const scene = file({ id: 'room', objects: [lamp] })
  expect(await volumeProblems(process.cwd(), [scene, lantern, bulb])).toEqual(uneven(scene, 'scale3D', 'cone'))
  const overrides = { 'sub/fog': { scale3D: { x: 0.5 } } }
  const balanced = file({ id: 'room', objects: [{ ...lamp, overrides }] })
  expect(await volumeProblems(process.cwd(), [balanced, lantern, bulb])).toEqual([])
})

function checkVolumes(kind: string, ...objects: unknown[]) {
  return volumeProblems(process.cwd(), [file({ id: 'hall', objects }, kind)])
}

for (const kind of ['scene3D', 'prefab3D'])
  test(kind + ' checks for a lamp where visible shafts overlap fog in world space', async () => {
    const fogVolume3D = { shape: 'box', size3D: { x: 1, y: 1, z: 1 } }
    const lightVolume3D = { shape: 'cone', radius: 1, length: 4 }
    const mist = { id: 'mist', components: { fogVolume3D } }
    const shaft = { id: 'shaft', components: { lightVolume3D } }
    const lamp = { id: 'lamp', components: { light3D: {} } }
    expect(await checkVolumes(kind, { id: 'both', components: { fogVolume3D, lightVolume3D } })).toHaveLength(1)
    const warnings = await checkVolumes(kind, mist, shaft)
    expect(warnings[0]?.message).toContain('makes no light')
    expect(warnings[0]?.fix).toContain('light3D')
    expect(await checkVolumes(kind, mist, shaft, lamp)).toEqual([])
    const parent = { id: 'arch', position3D: { x: 1.5, y: 3, z: 0 } }
    const child = { ...shaft, parent: 'arch' }
    expect(await checkVolumes(kind, parent, child, mist, lamp)).toHaveLength(1)
    parent.position3D.x = 3
    expect(await checkVolumes(kind, parent, child, mist)).toEqual([])
  })
