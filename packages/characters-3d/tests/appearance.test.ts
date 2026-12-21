import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { automataBase3D } from '@automataframework/base-3d'
import { boneNames3D, readGlb3D, readRig3D } from '@automataframework/3d/scene'
import {
  appearance3D,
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
    join(import.meta.dir, '../../../docs/superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md'),
    'utf8',
  )
  expect(recipe).toEqual(JSON.parse(spec.split('#### The appearance recipe')[1]!.split('```json')[1]!.split('```')[0]!))
  const checked = appearance3D(recipe)
  expect(checked).toMatchObject({ ...recipe, colours: 'custom', body: { ...recipe.body, headTilt: 0 } })
  expect(validateAppearance3D(example)).toEqual({ ok: true, value: checked })
  expect(appearanceKinds3D.appearance3D.parse(recipe)).toEqual(checked)
  expect(appearance3D({ ...recipe, colours: 'automata' }).colours).toBe('automata')
})

for (const { id, asset } of automataBase3D) {
  test(id + ' defaults use real landmarks and every control obeys its printed limits', () => {
    const defaults = defaultAppearance3D(id)
    expect(defaults.body.height).toBe(id === 'automata-boy' ? 176 : 164)
    expect(validateAppearance3D(defaults)).toEqual({ ok: true, value: defaults })
    const model = readGlb3D(asset.path, readFileSync(join(import.meta.dir, '../../base-3d', asset.path)))
    if (!model.ok) throw Error(model.problems[0]!.message)
    const rig = readRig3D(model.value, asset.path, boneNames3D('own'))
    if (!rig.ok) throw Error(rig.problems[0]!.message)
    for (const section of defaults.garment.sections)
      expect(rig.value.joints.map(({ name }) => name)).toContain(section.landmark)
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
  const { body, garment, hair } = recipe
  refused({ ...recipe, body: { ...body, size: 1 } }, 'body.size', '"size"')
  refused(
    { ...recipe, garment: { ...garment, fabric: { ...garment.fabric, shoes: undefined } } },
    'garment.fabric.shoes',
    '"fabric"',
  )
  refused({ ...recipe, body: { ...body, height: 800 } }, 'body.height', '"height"')
  refused({ ...recipe, garment: { ...garment, sections: garment.sections.slice(1) } }, 'garment.sections', '"sections"')
  const sections = [...garment.sections]
  sections.splice(1, 0, { landmark: 'spine_05', ease: 0.02 })
  refused({ ...recipe, garment: { ...garment, sections } }, 'garment.sections.2.landmark', '"spine_04"')
  refused({ ...recipe, hair: { ...hair, guide: [[0, 1, 0]] } }, 'hair.guide', '"guide"')
  refused(
    { ...recipe, hair: { ...hair, pieces: [{ width: 1, guide: hair.guide }] } },
    'hair.pieces.0.guide',
    '        "guide": [',
  )
})

test('RST-35 all colour slots opt into the nearest Resurrect 64 suggestion together', () => {
  const hex = '#fffefe'
  const fabric = Object.fromEntries(Object.keys(recipe.garment.fabric).map((key) => [key, hex]))
  const data = {
    ...recipe,
    skin: hex,
    garment: { ...recipe.garment, fabric },
    hair: { ...recipe.hair, base: hex, highlight: hex },
  }
  expect(appearance3D(data)).toMatchObject(data)
  expect(appearance3D({ ...data, colours: 'custom' })).toMatchObject(data)
  const source = JSON.stringify({ ...data, colours: 'automata' }, null, 2)
  const result = validateAppearance3D(source)
  if (result.ok) throw Error('Accepted off-palette colours')
  expect(result.problems).toHaveLength(8)
  for (const problem of result.problems) {
    expect(source.split('\n')[problem.line - 1]).toContain(hex)
    expect(problem.message).toContain('nearest colour is #ffffff')
  }
  expect(validateAppearance3D({ ...data, colours: 'automata', skin: '#xyzxyz' }).ok).toBe(false)
})

test('the palette equals all 64 inspection colours in order', () => {
  const metrics = readFileSync(join(import.meta.dir, '../../build-3d/src/features/inspect-metrics/metrics.ts'), 'utf8')
  expect(palette3D).toEqual(
    metrics
      .split('`')[1]!
      .split(/\s+/)
      .map((hex) => '#' + hex),
  )
  expect(new Set(palette3D).size).toBe(64)
  for (const hex of palette3D) expect(nearestPalette3D(hex.toUpperCase())).toBe(hex)
  expect(() => nearestPalette3D('red')).toThrow()
})
