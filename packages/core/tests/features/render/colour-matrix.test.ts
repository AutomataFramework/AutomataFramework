import { expect, test } from 'bun:test'
import { colourMatrixFilter, crtFilter, filterStep, filterSteps, gradeFilter } from '../../../src/render.ts'

const rows = [
  [1, 0, 0, 0.25],
  [0, 0.5, 0, 0],
  [0, -1, 2, -0.5],
]
const other = (name: string) => ({ name, id: name, on: true, settings: {} })
const entry = { id: 'ink', name: 'colourMatrix', on: true, settings: { rows } }
const frame = { width: 64, height: 32, milliseconds: 0, tick: 0, tickProgress: 0 }

test('colourMatrix validates three affine rows and exposure in stops', () => {
  const schema = colourMatrixFilter.settings.schema
  expect(schema.parse({ rows })).toEqual({ rows, exposure: 0 })
  for (const exposure of [-2, -0.5, 0.25, 2]) {
    const value = { rows, exposure }
    expect(schema.parse(value)).toEqual(value)
    expect(colourMatrixFilter.uniforms(value, frame)).toEqual(new Float32Array([...rows.flat(), exposure]))
  }
  for (const settings of [
    {},
    { rows: rows.slice(1) },
    { rows: [...rows, rows[0]] },
    { rows: rows.map((row) => row.slice(1)) },
    { rows: rows.map((row) => [...row, 0]) },
    { rows: [rows[0], rows[1], [0, 0, Infinity, 1]] },
    { rows, extra: true },
    ...[-2.01, 2.01, NaN, '1'].map((exposure) => ({ rows, exposure })),
  ])
    expect(schema.safeParse(settings).success).toBe(false)
})

test('colourMatrix keeps its authored position and builds one shader for all exposures', () => {
  const steps = filterSteps(
    [gradeFilter, crtFilter, { ...gradeFilter, name: 'pixel' }],
    [other('crt'), entry, other('pixel'), other('grade'), { ...entry, id: 'paper', settings: { rows, exposure: 2 } }],
  )
  expect(steps.map((step) => step.id)).toEqual(['ink', 'pixel', 'grade', 'paper', 'crt'])
  for (const item of [steps[0]!, steps[3]!]) {
    expect(item.filter).toBe(colourMatrixFilter)
    expect(filterStep(item)).toMatchObject({ history: false, features: [] })
  }
})
