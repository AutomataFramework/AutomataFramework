import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { contentValue, shader } from '@automataframework/core'
import { instanceShader } from '../../../src/material-draw/fields.ts'

const note = readFileSync(new URL('../../../../../docs/examples/instance-uniforms.md', import.meta.url), 'utf8')
const paint = contentValue(shader, JSON.parse(note.split('```json')[1]!.split('```')[0]!))
test('one material draws the example tints with an independent default for each box', () => {
  const layout = instanceShader(paint, {
    name: 'ink',
    inputs: [{ name: 'tint', type: 'vec3' }],
    features: [],
    parameters: [],
    build: () => {
      throw Error('Packing values does not compile a shader.')
    },
  })
  expect(layout.shader.inputs).toEqual([])
  expect(layout.names).toEqual(['tint'])
  const data = new Float32Array(6)
  layout.pack(data, 0, { tint: [0, 0, 1] })
  layout.pack(data, 3)
  expect([...data]).toEqual([0, 0, 1, 1, 0, 0])
  expect(() => layout.pack(data, 0, { tint: [1] })).toThrow('3 numbers for tint')
  expect(() => layout.pack(data, 0, { other: 1 })).toThrow('other')
})

test('a block fits sixteen numbers, counts vector components and keeps images on the material', () => {
  const fields = Array.from({ length: 5 }, (_, index) => ({ ...paint.fields[0], id: 'tint' + index }))
  const scalar = { id: 'size', label: 'Size', type: 'number', start: 1, per: 'instance' }
  const picture = { id: 'logo', label: 'Logo', type: 'image', start: 'badge' }
  const check = (...extra: unknown[]) => contentValue(shader, { ...paint, fields: [...fields, scalar, ...extra] })
  expect(check(picture).fields).toHaveLength(7)
  expect(() => check({ ...scalar, id: 'width' })).toThrow(/paint.*17.*16/)
  expect(() => check({ ...picture, per: 'instance' })).toThrow('Images belong to the material')
})
