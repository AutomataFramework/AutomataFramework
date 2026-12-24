import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { firstUid } from '@automataframework/core'
import { content } from '../../../src/export/content.ts'
import { asWritten, templateGame } from '../../lib/tools.ts'

test('check saves a legacy kit once and content describes the kit, prop and sound fields', async () => {
  const cwd = templateGame()
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dirname, '../../../../3d'), join(modules, '3d'), 'junction')
    const list = join(cwd, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(list, 'utf8'))
    const path = 'content/rail.json'
    const kit = join(cwd, 'public', path)
    manifest.content.push({ id: 'rail', kind: 'blueprint3D', path })
    writeFileSync(list, JSON.stringify(manifest))
    writeFileSync(kit, JSON.stringify({ id: 'rail', parameters: {}, body: [{ kind: 'let', name: 'width', value: 2 }] }))
    const saved = await asWritten(cwd, ['check', '--write'])
    expect(saved.code, saved.said).toBe(0)
    expect(JSON.parse(readFileSync(kit, 'utf8'))).toMatchObject({
      format: 1,
      kind: 'blueprint3D',
      uid: firstUid('blueprint3D', 'rail'),
      body: [{ id: 'node-1' }],
    })
    expect(await asWritten(cwd, ['check', '--write'])).toEqual({
      code: 0,
      said: 'All good. The game is ready to play.',
    })
    for (const kind of ['prop3D', 'sound'])
      manifest.content.push({ id: kind.toLowerCase(), kind, path: 'content/' + kind + '.json' })
    writeFileSync(list, JSON.stringify(manifest))
    const files = await content.run({}, { cwd, env: {}, say() {} })
    expect(files.ok && files.value.slice(-3)).toMatchObject([
      { kind: 'blueprint3D', schema: { properties: { body: expect.any(Object) } } },
      { kind: 'prop3D', schema: { properties: { model: { type: 'string' } } } },
      { kind: 'sound', schema: { properties: { file: { type: 'string' } } } },
    ])
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
