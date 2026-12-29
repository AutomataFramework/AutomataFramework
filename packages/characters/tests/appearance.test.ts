import { contours } from '../src/recipe/controls.ts'
import { madeFrom } from '../src/recipe/schema.ts'
import { files } from './files.ts'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resurrect64 } from '@automataframework/world-builder'
import { automataBase } from '@automataframework/base-figures'
import { contentValue, readContent } from '@automataframework/core'
import { boneNames, readGlb, readRig } from '@automataframework/3d/scene'
import {
  appearance,
  authorFigure,
  appearanceKinds,
  controlLimits,
  defaultAppearance,
  nearestPalette,
  palette3D,
  validateAppearance,
} from '../src/author.ts'

const example = readFileSync(join(import.meta.dir, '../../../docs/examples/appearance3D.json'), 'utf8')
const recipe = JSON.parse(example)

test('RST-35 the published recipe matches the spec and keeps custom colours by default', async () => {
  const spec = readFileSync(
    join(
      import.meta.dir,
      '../../../docs/superpowers/specs/2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md',
    ),
    'utf8',
  )
  const { outfit } = JSON.parse(
    '{' + spec.split('#### Format 2 of the recipe')[1]!.split('```json')[1]!.split('```')[0]! + '}',
  )
  expect(recipe.outfit).toEqual(appearance({ ...recipe, format: 2, outfit }).outfit)
  const checked = appearance(recipe)
  expect(checked).toMatchObject({ ...recipe, colours: 'custom', body: { ...recipe.body, headTilt: 0 } })
  expect(await validateAppearance(example)).toEqual({ ok: true, value: checked })
  expect(contentValue(appearanceKinds.appearance3D, recipe)).toEqual(checked)
  expect(appearance({ ...recipe, format: 2, colours: 'automata' }).colours).toBe('resurrect64')
})

for (const { id, asset } of automataBase) {
  test(id + ' neutral contours preserve the earlier recipe and each adjustment enters its digest', () => {
    const neutral = defaultAppearance(id)
    for (const group of ['body', 'face'] as const) {
      for (const name of Object.keys(contours[group])) {
        const changed = defaultAppearance(id)
        expect(neutral[group]).toHaveProperty(name, 0.5)
        expect(madeFrom(neutral)[group]).not.toHaveProperty(name)
        Object.assign(changed[group], { [name]: 0.75 })
        expect(madeFrom(changed)[group]).toHaveProperty(name, 0.75)
      }
    }
  })
  test(id + ' defaults use real landmarks and every control obeys its printed limits', async () => {
    const defaults = defaultAppearance(id)
    expect(defaults.body.height).toBe(id === automataBase[0].id ? 176 : 164)
    expect(await validateAppearance(defaults)).toEqual({ ok: true, value: defaults })
    const model = readGlb(asset.path, readFileSync(join(import.meta.dir, '../../base-figures', asset.path)))
    if (!model.ok) throw Error(model.problems[0]!.message)
    const rig = readRig(model.value, asset.path, boneNames('own'))
    if (!rig.ok) throw Error(rig.problems[0]!.message)
    for (const section of defaults.outfit[0]!.panels[0]!.along)
      expect(rig.value.joints.map(({ name }) => name)).toContain(String(section.at))
    const limits = controlLimits(id)
    for (const group of ['body', 'face'] as const) {
      expect(Object.keys(limits[group])).toHaveLength(group === 'body' ? 30 : 23)
      for (const [name, { min, neutral, max }] of Object.entries(limits[group])) {
        expect(defaults[group]).toHaveProperty(name, neutral)
        for (const value of [min - 0.01, min, max, max + 0.01]) {
          const data = { ...defaults, [group]: { ...defaults[group], [name]: value } }
          // oxlint-disable-next-line no-await-in-loop -- compare each bound with its own diagnostic.
          const result = await validateAppearance(data)
          expect(result.ok).toBe(value === min || value === max)
          if (result.ok) expect(result.value[group]).toHaveProperty(name, value)
          else expect(() => appearance(data)).toThrow(name)
        }
      }
    }
  })
}

async function refused(data: unknown, path: string, marker: string) {
  const source = JSON.stringify(data, null, 2)
  const result = await validateAppearance(source, 'keeper.json')
  if (result.ok) throw Error('Accepted ' + path)
  const line = source.split('\n').findIndex((row) => row.includes(marker)) + 1
  expect(line).toBeGreaterThan(0)
  expect(result.problems).toContainEqual(
    expect.objectContaining({
      file: 'keeper.json',
      line,
      path: path.split('.').map((key) => (/^\d+$/.test(key) ? Number(key) : key)),
      message: expect.stringContaining(path),
    }),
  )
}

test('RST-35 errors point to the field or the nearest parent of a missing field', async () => {
  const {
    body,
    outfit: [garment],
    hair,
  } = recipe
  await refused({ ...recipe, body: { ...body, size: 1 } }, 'body.size', '"size"')
  await refused(
    { ...recipe, outfit: [{ ...garment, fabric: { ...garment.fabric, trim: undefined } }] },
    'outfit.0.fabric.trim',
    '"fabric"',
  )
  await refused({ ...recipe, body: { ...body, height: 800 } }, 'body.height', '"height"')
  const [panel, ...others] = garment.panels
  const invalid = (along: unknown[]) => ({
    ...recipe,
    outfit: [{ ...garment, panels: [{ ...panel, along }, ...others] }],
  })
  await refused(invalid(panel.along.slice(1, 2)), 'outfit.0.panels.0.along', '"along"')
  const stations = [...panel.along]
  stations.splice(1, 0, { id: 'chest', at: 'spine_05', ease: 0.02 })
  await refused(invalid(stations), 'outfit.0.panels.0.along.2.at', '"spine_04"')
  await refused({ ...recipe, hair: { ...hair, guide: [[0, 1, 0]] } }, 'hair.guide', '"guide"')
  await refused(
    { ...recipe, hair: { ...hair, pieces: [{ id: 'lock', width: 1, guide: hair.guide }] } },
    'hair.pieces.0.guide',
    '        "guide": [',
  )
})

test('RST-144 a tailored garment names real panels and keeps boot trims on the feet', async () => {
  const boots = {
    id: 'boots',
    slot: 'feet',
    worn: true,
    thickness: 0.004,
    cut: 'tailored',
    weave: 'leather',
    pattern: 'solid',
    fabric: { shell: '#4d3325', lining: '#241a14', trim: '#6b4a33' },
    panels: [
      {
        id: 'upper',
        on: 'foot-left',
        around: [-0.5, 0.5],
        nu: 9,
        nv: 9,
        along: [0, 1].map((at) => ({ id: 'at-' + at, at, ease: 0.006 })),
      },
    ],
    trims: [{ id: 'laces', kind: 'laces', panel: 'upper', rows: 5 }],
  }
  const wear = (change: object) => ({ ...recipe, outfit: [{ ...boots, ...change }] })
  const hair = { ...recipe.hair, lift: 0.3, wave: 0.5, flick: -0.2, sweep: 0.4, shag: 0.6 }
  expect((await validateAppearance({ ...wear({}), hair })).ok).toBe(true)
  await refused({ ...recipe, hair: { ...hair, lift: 0.7 } }, 'hair.lift', '"lift"')
  await refused(
    wear({ trims: [{ id: 'laces', kind: 'laces', panel: 'tongue', rows: 5 }] }),
    'outfit.0.trims.0.panel',
    '"tongue"',
  )
  await refused(wear({ cut: 'close' }), 'outfit.0.trims.0.panel', '"panel"')
  const [upper] = boots.panels
  const along = [
    { id: 'low', at: 'crotch', ease: 0.01 },
    { id: 'high', at: 'spine_01', ease: 0.01 },
  ]
  await refused(wear({ panels: [{ ...upper, on: 'torso', along }] }), 'outfit.0.trims.0.panel', '"panel"')
  await refused(wear({ panels: [{ ...upper, on: 'head' }], trims: [] }), 'outfit.0.panels.0.on', '"on"')
  await refused(
    wear({ cut: 'close', panels: [{ ...upper, on: 'sling-left', along }], trims: [] }),
    'outfit.0.panels.0.on',
    '"on"',
  )
})

test('RST-35 all colour slots opt into the nearest Resurrect 64 suggestion together', async () => {
  const hex = '#fffefe'
  const fabric = Object.fromEntries(Object.keys(recipe.outfit[0].fabric).map((key) => [key, hex]))
  const data = {
    ...recipe,
    skin: hex,
    outfit: [
      { ...recipe.outfit[0], fabric },
      { ...recipe.outfit[0], id: 'spare', worn: false, fabric },
    ],
    hair: { ...recipe.hair, base: hex, highlight: hex },
  }
  expect(appearance(data)).toMatchObject(data)
  expect(appearance({ ...data, colours: 'custom' })).toMatchObject(data)
  const source = JSON.stringify({ ...data, format: 2, colours: 'automata' }, null, 2)
  const result = await validateAppearance(source)
  if (result.ok) throw Error('Accepted off-palette colours')
  expect(result.problems).toHaveLength(9)
  for (const problem of result.problems) {
    expect(source.split('\n')[problem.line - 1]).toContain(hex)
    expect(problem.message).toContain('nearest colour is #ffffff')
  }
  expect((await validateAppearance({ ...data, format: 2, colours: 'automata', skin: '#xyzxyz' })).ok).toBe(false)
})

test('the palette equals all 64 inspection colours in order', () => {
  expect(palette3D).toEqual(resurrect64)
  expect(new Set(palette3D).size).toBe(64)
  for (const hex of palette3D) expect(nearestPalette(hex.toUpperCase())).toBe(hex)
  expect(() => nearestPalette('red')).toThrow()
})

test('RST-116 format 1 points to outfit and bad joins point to the offending edge', async () => {
  const previous = { format: 1, garment: {}, id: recipe.id }
  const legacy = await validateAppearance(JSON.stringify(previous, null, 2))
  if (legacy.ok) throw Error('Accepted format 1')
  expect(legacy.problems).toHaveLength(1)
  expect(legacy.problems[0]!.message).toMatch(/^[^.]*outfit[^.]*\.$/)
  expect(legacy.problems[0]!.line).toBe(2)
  const read = readContent(appearanceKinds.appearance3D, previous)
  if (read.ok) throw Error('Accepted format 1 as content')
  expect(read.problems).toMatchObject([{ path: ['format'], message: expect.stringContaining('an outfit list.') }])
  const authored = await authorFigure(recipe.base, { ...recipe, ...previous }, files)
  if (authored.ok) throw Error('Authored format 1')
  expect(authored.problems.map((issue) => issue.message)).toEqual([legacy.problems[0]!.message])
  const garment = recipe.outfit[0]
  for (const edge of ['missing.u1', 'front.u2', 'sleeve.v1', 'front.u1']) {
    const seams = [garment.seams[0], { id: 'bad', join: ['front.u0', edge] }]
    const source = JSON.stringify({ ...recipe, outfit: [{ ...garment, seams }] }, null, 2)
    // oxlint-disable-next-line no-await-in-loop -- report the offending edge in fixture order.
    const result = await validateAppearance(source)
    if (result.ok) throw Error('Accepted ' + edge)
    expect(result.problems[0]).toMatchObject({
      line: source.slice(0, source.lastIndexOf(edge)).split('\n').length,
      path: ['outfit', 0, 'seams', 1, 'join', 1],
    })
  }
  expect((await validateAppearance({ ...recipe, outfit: [garment, { ...garment, id: 'spare' }] })).ok).toBe(false)
})

const problems = async (data: object) => {
  const result = await validateAppearance(data)
  return result.ok ? [] : result.problems.map(({ message, fix }) => message + fix)
}
test('a format 2 recipe reads forward to format 4 with one name for the palette', async () => {
  const palette = { ...recipe, skin: 'source', outfit: defaultAppearance(recipe.base).outfit }
  const hair = { ...recipe.hair, base: '#45293f', highlight: '#966c6c' }
  const older = appearance({ ...palette, hair, format: 2, colours: 'automata' })
  expect(older).toMatchObject({ format: 4, colours: 'resurrect64' })
  expect(appearance({ ...palette, hair, format: 4, colours: 'resurrect64' })).toEqual(older)
  expect(await problems({ ...recipe, format: 4, colours: 'automata' })).toEqual([
    '"colours" must be custom, resurrect64 or a palette file.',
  ])
  expect(await problems({ ...recipe, format: undefined })).toEqual(['"format" is missing.Add it.'])
  expect(await problems({ ...recipe, format: 5 })).toEqual([
    'appearance3D.json has format 5. This version reads format 4.Update the Framework to open it.',
  ])
})
