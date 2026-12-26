import { expect, test } from 'bun:test'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { contentValue, emitter } from '@automataframework/core'
import sparks from '../../../../../docs/examples/sparks.json' with { type: 'json' }
import { gate } from '../../../src/export/check.ts'
import { cli, templateGame } from '../../lib/tools.ts'

const path = 'content/sparks.json'
function game(text: string) {
  const root = templateGame()
  const file = join(root, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.content.push({ id: 'sparks', kind: 'emitter', path })
  writeFileSync(join(root, 'public/ember.png'), new Uint8Array([1]))
  manifest.assets.push({ id: 'ember', kind: 'image', path: 'ember.png' })
  writeFileSync(file, JSON.stringify(manifest))
  writeFileSync(join(root, 'public', path), text)
  return root
}

for (const [key, value] of [
  ['count', 400],
  ['count', 1.5],
  ['life', 0],
  ['size', 5],
  ['speed', { least: 2, most: 1 }],
  ['speed', { least: -1, most: 1 }],
  ['speed', { least: 1, most: 101 }],
  ['spread', 181],
  ['direction', [0, 0, 0]],
  ['gravity', -101],
  ['colours', []],
  ['repeat', 0.04],
  ['repeat', 61],
  ['seed', 2147483648],
] as const) {
  test(`check and code agree on emitter.${key} = ${JSON.stringify(value)}`, async () => {
    const text = JSON.stringify({ ...sparks, [key]: value }, null, 2)
    const root = game(text)
    try {
      const { problems } = await gate(root)
      const field = key === 'speed' ? (value.most > 100 ? 'most' : 'least') : key
      const line = text.split('\n').findIndex((row) => row.includes('"' + field + '"')) + 1
      expect(problems).toHaveLength(1)
      expect(problems[0]).toMatchObject({ file: 'public/' + path, line })
      expect(problems[0]!.message).toContain(field)
      expect(() => contentValue(emitter, JSON.parse(text))).toThrow(problems[0]!.message)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

test('check locates a missing emitter material and suggests the listed picture', async () => {
  const text = JSON.stringify({ ...sparks, material: 'embers' }, null, 2)
  const root = game(text)
  try {
    const result = await cli(root, ['check'])
    const line = text.split('\n').findIndex((row) => row.includes('"embers"')) + 1
    expect(result.code).toBe(1)
    expect(result.said).toContain(`public/${path}, line ${line}: No material3D or image named "embers" is listed.`)
    expect(result.said).toContain('Did you mean "ember"?')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
