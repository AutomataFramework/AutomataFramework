import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resurrect64 } from '@automataframework/build-3d'
import { automataBase3D } from '@automataframework/base-3d'
import { contentValue, readContent } from '@automataframework/core'
import { boneNames3D, readGlb3D, readRig3D } from '@automataframework/3d/scene'
import {
  appearance3D,
  authorFigure3D,
  appearanceKinds3D,
  controlLimits3D,
  defaultAppearance3D,
  nearestPalette3D,
  palette3D,
  validateAppearance3D,
} from '../src/author.ts'

const example = readFileSync(join(import.meta.dir, '../../../docs/examples/appearance3D.json'), 'utf8')
const recipe = JSON.parse(example)

test('RST-35 the published recipe matches the spec and keeps custom colours by default', () => {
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
  expect(recipe.outfit).toEqual(appearance3D({ ...recipe, format: 2, outfit }).outfit)
  const checked = appearance3D(recipe)
  expect(checked).toMatchObject({ ...recipe, colours: 'custom', body: { ...recipe.body, headTilt: 0 } })
  expect(validateAppearance3D(example)).toEqual({ ok: true, value: checked })
  expect(contentValue(appearanceKinds3D.appearance3D, recipe)).toEqual(checked)
  expect(appearance3D({ ...recipe, format: 2, colours: 'automata' }).colours).toBe('resurrect64')
})

for (const { id, asset } of automataBase3D) {
  test(id + ' defaults use real landmarks and every control obeys its printed limits', () => {
    const defaults = defaultAppearance3D(id)
    expect(defaults.body.height).toBe(id === automataBase3D[0].id ? 176 : 164)
    expect(validateAppearance3D(defaults)).toEqual({ ok: true, value: defaults })
    const model = readGlb3D(asset.path, readFileSync(join(import.meta.dir, '../../base-3d', asset.path)))
    if (!model.ok) throw Error(model.problems[0]!.message)
    const rig = readRig3D(model.value, asset.path, boneNames3D('own'))
    if (!rig.ok) throw Error(rig.problems[0]!.message)
    for (const section of defaults.outfit[0]!.panels[0]!.along)
      expect(rig.value.joints.map(({ name }) => name)).toContain(String(section.at))
    const limits = controlLimits3D(id)
    for (const group of ['body', 'face'] as const) {
      expect(Object.keys(limits[group])).toHaveLength(group === 'body' ? 22 : 18)
      for (const [name, { min, neutral, max }] of Object.entries(limits[group])) {
        expect(defaults[group]).toHaveProperty(name, neutral)
        for (const value of [min - 0.01, min, max, max + 0.01]) {
          const data = { ...defaults, [group]: { ...defaults[group], [name]: value } }
          const result = validateAppearance3D(data)
          expect(result.ok).toBe(value === min || value === max)
          if (result.ok) expect(result.value[group]).toHaveProperty(name, value)
          else expect(() => appearance3D(data)).toThrow(name)
        }
      }
    }
  })
}

function refused(data: unknown, path: string, marker: string) {
  const source = JSON.stringify(data, null, 2)
  const result = validateAppearance3D(source, 'keeper.json')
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

test('RST-35 errors point to the field or the nearest parent of a missing field', () => {
  const {
    body,
    outfit: [garment],
    hair,
  } = recipe
  refused({ ...recipe, body: { ...body, size: 1 } }, 'body.size', '"size"')
  refused(
    { ...recipe, outfit: [{ ...garment, fabric: { ...garment.fabric, trim: undefined } }] },
    'outfit.0.fabric.trim',
    '"fabric"',
  )
  refused({ ...recipe, body: { ...body, height: 800 } }, 'body.height', '"height"')
  const [panel, ...others] = garment.panels
  const invalid = (along: unknown[]) => ({
    ...recipe,
    outfit: [{ ...garment, panels: [{ ...panel, along }, ...others] }],
  })
  refused(invalid(panel.along.slice(1, 2)), 'outfit.0.panels.0.along', '"along"')
  const stations = [...panel.along]
  stations.splice(1, 0, { id: 'chest', at: 'spine_05', ease: 0.02 })
  refused(invalid(stations), 'outfit.0.panels.0.along.2.at', '"spine_04"')
  refused({ ...recipe, hair: { ...hair, guide: [[0, 1, 0]] } }, 'hair.guide', '"guide"')
  refused(
    { ...recipe, hair: { ...hair, pieces: [{ id: 'lock', width: 1, guide: hair.guide }] } },
    'hair.pieces.0.guide',
    '        "guide": [',
  )
})

test('RST-144 a tailored garment names real panels and keeps boot trims on the feet', () => {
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
  expect(validateAppearance3D({ ...wear({}), hair }).ok).toBe(true)
  refused({ ...recipe, hair: { ...hair, lift: 0.7 } }, 'hair.lift', '"lift"')
  refused(
    wear({ trims: [{ id: 'laces', kind: 'laces', panel: 'tongue', rows: 5 }] }),
    'outfit.0.trims.0.panel',
    '"tongue"',
  )
  refused(wear({ cut: 'close' }), 'outfit.0.trims.0.panel', '"panel"')
  const [upper] = boots.panels
  const along = [
    { id: 'low', at: 'crotch', ease: 0.01 },
    { id: 'high', at: 'spine_01', ease: 0.01 },
  ]
  refused(wear({ panels: [{ ...upper, on: 'torso', along }] }), 'outfit.0.trims.0.panel', '"panel"')
  refused(wear({ panels: [{ ...upper, on: 'head' }], trims: [] }), 'outfit.0.panels.0.on', '"on"')
  refused(
    wear({ cut: 'close', panels: [{ ...upper, on: 'sling-left', along }], trims: [] }),
    'outfit.0.panels.0.on',
    '"on"',
  )
})

test('RST-35 all colour slots opt into the nearest Resurrect 64 suggestion together', () => {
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
  expect(appearance3D(data)).toMatchObject(data)
  expect(appearance3D({ ...data, colours: 'custom' })).toMatchObject(data)
  const source = JSON.stringify({ ...data, format: 2, colours: 'automata' }, null, 2)
  const result = validateAppearance3D(source)
  if (result.ok) throw Error('Accepted off-palette colours')
  expect(result.problems).toHaveLength(9)
  for (const problem of result.problems) {
    expect(source.split('\n')[problem.line - 1]).toContain(hex)
    expect(problem.message).toContain('nearest colour is #ffffff')
  }
  expect(validateAppearance3D({ ...data, format: 2, colours: 'automata', skin: '#xyzxyz' }).ok).toBe(false)
})

test('the palette equals all 64 inspection colours in order', () => {
  expect(palette3D).toEqual(resurrect64)
  expect(new Set(palette3D).size).toBe(64)
  for (const hex of palette3D) expect(nearestPalette3D(hex.toUpperCase())).toBe(hex)
  expect(() => nearestPalette3D('red')).toThrow()
})

test('RST-116 format 1 points to outfit and bad joins point to the offending edge', () => {
  const previous = { format: 1, garment: {}, id: recipe.id }
  const legacy = validateAppearance3D(JSON.stringify(previous, null, 2))
  if (legacy.ok) throw Error('Accepted format 1')
  expect(legacy.problems).toHaveLength(1)
  expect(legacy.problems[0]!.message).toMatch(/^[^.]*outfit[^.]*\.$/)
  expect(legacy.problems[0]!.line).toBe(2)
  const read = readContent(appearanceKinds3D.appearance3D, previous)
  if (read.ok) throw Error('Accepted format 1 as content')
  expect(read.problems).toMatchObject([{ path: ['format'], message: expect.stringContaining('an outfit list.') }])
  const authored = authorFigure3D(recipe.base, { ...recipe, ...previous })
  if (authored.ok) throw Error('Authored format 1')
  expect(authored.problems.map((issue) => issue.message)).toEqual([legacy.problems[0]!.message])
  const garment = recipe.outfit[0]
  for (const edge of ['missing.u1', 'front.u2', 'sleeve.v1', 'front.u1']) {
    const seams = [garment.seams[0], { id: 'bad', join: ['front.u0', edge] }]
    const source = JSON.stringify({ ...recipe, outfit: [{ ...garment, seams }] }, null, 2)
    const result = validateAppearance3D(source)
    if (result.ok) throw Error('Accepted ' + edge)
    expect(result.problems[0]).toMatchObject({
      line: source.slice(0, source.lastIndexOf(edge)).split('\n').length,
      path: ['outfit', 0, 'seams', 1, 'join', 1],
    })
  }
  expect(validateAppearance3D({ ...recipe, outfit: [garment, { ...garment, id: 'spare' }] }).ok).toBe(false)
})

const problems = (data: object) => {
  const result = validateAppearance3D(data)
  return result.ok ? [] : result.problems.map(({ message, fix }) => message + fix)
}
test('a format 2 recipe reads forward to format 4 with one name for the palette', () => {
  const palette = { ...recipe, skin: 'source', outfit: defaultAppearance3D(recipe.base).outfit }
  const hair = { ...recipe.hair, base: '#45293f', highlight: '#966c6c' }
  const older = appearance3D({ ...palette, hair, format: 2, colours: 'automata' })
  expect(older).toMatchObject({ format: 4, colours: 'resurrect64' })
  expect(appearance3D({ ...palette, hair, format: 4, colours: 'resurrect64' })).toEqual(older)
  expect(problems({ ...recipe, format: 4, colours: 'automata' })).toEqual([
    '"colours" must be custom, resurrect64 or a palette file.',
  ])
  expect(problems({ ...recipe, format: undefined })).toEqual(['"format" is missing.Add it.'])
  expect(problems({ ...recipe, format: 5 })).toEqual([
    'appearance3D.json has format 5. This version reads format 4.Update the Framework to open it.',
  ])
})
