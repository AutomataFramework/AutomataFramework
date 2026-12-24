import { test, expect } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { loadGame } from '@automataframework/core'
import { cli } from '../../../../tools/tests/lib/tools.ts'
import { effectCheck3D, sceneCheck3D, sceneKinds3D, resolveScene3D } from '../../../src/scene.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { glb, splatFile } from '../../lib/glb.ts'

const entry = { id: 'yard', kind: 'scene3D', path: 'content/yard.json' }
const top = { ...manifest, content: [entry] }
const lamp = { id: 'lamp' }
const cases: [string, unknown, string, string[]][] = [
  ['missing parent', { objects: [{ ...lamp, parent: 'roof' }] }, '"parent"', ['lamp', 'roof']],
  [
    'parent loop',
    {
      objects: [
        { ...lamp, parent: 'roof' },
        { id: 'roof', parent: 'lamp' },
      ],
    },
    '"parent": "lamp"',
    ['lamp', 'roof', 'loop'],
  ],
  ['unknown prefab', { objects: [{ ...lamp, prefab: 'light' }] }, '"prefab"', ['lamp', 'light']],
  [
    'prefab loop',
    { prefabs: { light: { objects: [{ ...lamp, prefab: 'light' }] } }, objects: [{ id: 'east', prefab: 'light' }] },
    '"prefab"',
    ['light', 'lamp', 'loop'],
  ],
  [
    'unknown override',
    {
      prefabs: { light: { objects: [lamp] } },
      objects: [{ id: 'east', prefab: 'light', overrides: { bulb: { visible: false } } }],
    },
    '"bulb"',
    ['east', 'bulb'],
  ],
  ['duplicate', { objects: [lamp, lamp] }, '"id": "lamp"', ['lamp', 'unique']],
  [
    'rotation',
    { objects: [{ ...lamp, rotation3D: { x: 0, y: 0, z: 0, w: 2 } }] },
    '"rotation3D"',
    ['lamp', 'length 1'],
  ],
  ['scale', { objects: [{ ...lamp, scale3D: { x: 1, y: 0, z: 1 } }] }, '"scale3D"', ['lamp', 'nonzero']],
  ['unknown field', { objects: [{ ...lamp, colour: 'blue' }] }, '"colour"', ['lamp', 'colour']],
  [
    'unknown component',
    { objects: [{ ...lamp, components: { body3D: {} } }] },
    '"body3D"',
    ['lamp', 'nothing in this game reads "body3D"'],
  ],
  ['missing model', { objects: [{ ...lamp, model: 'bulb' }] }, '"model"', ['lamp', 'bulb', 'model3D']],
  [
    'unsupported surface',
    { objects: [{ ...lamp, model: 'crate', surface: 'splat' }] },
    '"surface"',
    ['lamp', 'crate', 'splats'],
  ],
]
async function check(
  text: string,
  installed = true,
  bytes = glb(),
  surface: 'mesh' | 'splat' = 'mesh',
  prefab?: object,
) {
  const cwd = mkdtempSync(join(tmpdir(), 'scenes-'))
  try {
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'content'), { recursive: true })
    const assets = installed ? [{ surface, id: 'crate', kind: 'model3D', path: 'crate.glb' }] : []
    const content = [entry]
    if (prefab) {
      content.push({ kind: 'prefab3D', id: 'light', path: 'content/light.json' })
      writeFileSync(join(folder, 'content/light.json'), JSON.stringify(prefab, null, 2))
    }
    writeFileSync(join(folder, 'automata.json'), JSON.stringify({ ...top, content, assets }, null, 2))
    writeFileSync(join(folder, entry.path), text)
    if (installed) {
      writeFileSync(join(folder, 'crate.glb'), bytes)
      const modules = join(cwd, 'node_modules/@automataframework')
      mkdirSync(modules, { recursive: true })
      symlinkSync(resolve(import.meta.dirname, '../../..'), join(modules, '3d'), 'junction')
    }
    const { code: status, said } = await cli(cwd, ['check'])
    const lines = said.split('\n')
    return { lines, status }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
const header = { format: 1, id: entry.id, kind: entry.kind }
for (const [name, body, field, words] of cases) {
  test('3D-41 and 3D-46 ' + name, async () => {
    const data = { ...header, ...(body as object) }
    const text = JSON.stringify(data, null, 2)
    const lines = text.split('\n')
    const line =
      1 +
      (name === 'duplicate'
        ? lines.findLastIndex((row) => row.includes(field))
        : lines.findIndex((row) => row.includes(field)))
    const { status, lines: output } = await check(text)
    expect(status).toBe(1)
    expect(output).toHaveLength(1)
    expect(output[0]).toStartWith('public/content/yard.json, line ' + line + ':')
    for (const word of words) expect(output[0]).toContain(word)
    const assets = [{ kind: 'model3D', id: 'crate', path: 'crate.glb' }]
    const loaded = await loadGame(
      async (path) => (path === 'automata.json' ? JSON.stringify({ ...top, assets, extensions: ['stage'] }) : text),
      undefined,
      {
        extensions: [
          {
            name: 'stage',
            kinds: sceneKinds3D,
            links: [
              {
                ...sceneCheck3D,
                problems: (content) => sceneCheck3D.problems({ ...content, readModelBytes: () => glb() }),
              },
            ],
          },
        ],
      },
    )
    if (loaded.ok) throw new Error('Accepted ' + name)
    expect(loaded.problems).toHaveLength(1)
    expect(loaded.problems[0]?.line).toBe(line)
    if (name.includes('loop')) expect(() => resolveScene3D(sceneKinds3D.scene3D.schema.parse(data))).toThrow()
  })
}
test('3D-46 the package supplies the shape for a valid scene', async () => {
  const text = JSON.stringify({ ...header, objects: [lamp] })
  expect((await check(text)).status).toBe(0)
  const missing = await check(text, false)
  expect(missing.status).toBe(1)
  expect(missing.lines[0]).toContain('Add @automataframework/3d')
})
async function accepts(kind: string, id = 'yard') {
  const file = { ...entry, id, kind }
  const loaded = await loadGame(async (path) =>
    JSON.stringify(path === 'automata.json' ? { ...manifest, content: [file] } : { format: 1, id, kind }),
  )
  return loaded.ok
}
test('D8 only kind names allow the dimension suffix', async () => {
  expect(await accepts('map2D')).toBe(true)
  expect(await accepts('map3D')).toBe(true)
  expect(await accepts('map3D-extra')).toBe(false)
  expect(await accepts('map4D')).toBe(false)
  expect(await accepts('map3D', 'yard3D')).toBe(false)
})

test('3D-46 a scene can request actual splats from a splat or dual model', async () => {
  const text = JSON.stringify({ ...header, objects: [{ ...lamp, model: 'crate', surface: 'splat' }] })
  expect((await check(text, true, glb(splatFile()), 'splat')).status).toBe(0)
  expect((await check(text, true, glb(splatFile([0, 0, 0], false, true)))).status).toBe(0)
})

test('model and effect checks ignore wrong-kind and malformed prefab targets', () => {
  const yard = {
    ...header,
    objects: [{ id: 'east', prefab: 'light', overrides: { bulb: { surface: 'splat' } } }],
  }
  const bulb = { id: 'bulb', model: 'crate', components: { lamp3D: { lamp: 'unlisted' } } }
  for (const light of [
    { kind: 'custom', objects: [bulb] },
    { kind: 'prefab3D', objects: {} },
  ]) {
    const input = {
      manifest: {
        ...top,
        format: 2 as const,
        extensions: [],
        orientations: 'both' as const,
        fullscreen: 'optional' as const,
        assets: [{ id: 'crate', kind: 'model3D' as const, path: 'crate.glb' }],
        content: [entry, { id: 'light', kind: light.kind, path: 'content/light.json' }],
      },
      files: { yard, light },
    }
    expect(sceneCheck3D.problems({ ...input, readModelBytes: () => glb() })).toEqual([])
    expect(effectCheck3D.problems(input)).toEqual([])
  }
})

test('a partial lamp override keeps the missing effect on its prefab line', async () => {
  const prefab = {
    kind: 'prefab3D',
    format: 1,
    id: 'light',
    objects: [{ id: 'bulb', components: { lamp3D: { lamp: 'unlisted' } } }],
  }
  const text = JSON.stringify({
    ...header,
    objects: [{ id: 'east', prefab: 'light', overrides: { bulb: { components: { lamp3D: { on: false } } } } }],
  })
  const result = await check(text, true, glb(), 'mesh', prefab)
  expect(result.status).toBe(1)
  const line =
    JSON.stringify(prefab, null, 2)
      .split('\n')
      .findIndex((row) => row.includes('unlisted')) + 1
  expect(result.lines[0]).toStartWith('public/content/light.json, line ' + line + ':')
  expect(result.lines[0]).toContain('unlisted')
})
