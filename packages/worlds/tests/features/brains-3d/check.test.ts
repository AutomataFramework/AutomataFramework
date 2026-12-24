import type { Manifest } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { paths } from '@automataframework/extensions/paths'
import { cli } from '../../../../tools/tests/lib/tools.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'
import { resident } from './resident.ts'

test('PHY-55 automata check resolves sectors and portals and locates a missing place', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'porter-'))
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    for (const part of ['worlds', 'extensions'])
      symlinkSync(resolve(import.meta.dirname, '../../../..', part), join(modules, part), 'junction')
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'content'), { recursive: true })
    mkdirSync(join(cwd, 'messages'))
    writeFileSync(join(cwd, 'messages/en.json'), '{}')
    const file = structuredClone(harbour)
    file.pieces = {}
    file.sectors[0]!.pieces = []
    const content = [file, resident].map(({ id, kind }) => ({ id, kind, path: 'content/' + id + '.json' }))
    writeFileSync(join(folder, 'content/harbour.json'), JSON.stringify(file))
    writeFileSync(join(folder, 'pin.png'), new Uint8Array([1]))
    const manifest: Manifest = {
      format: 1,
      id: 'town',
      name: 'Town',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      content,
      assets: [{ id: 'pin', kind: 'image', path: 'pin.png' }],
      extensions: ['paths', 'brains'],
    }
    writeFileSync(join(folder, 'automata.json'), JSON.stringify(manifest))
    async function check(place: string) {
      const json = JSON.stringify(resident, null, 2).replace('"yard"', JSON.stringify(place))
      const path = 'content/porter.json'
      writeFileSync(join(folder, path), json)
      expect(paths.check!.files!([{ kind: 'brain', path, value: JSON.parse(json) }], manifest)).toEqual([])
      const { code: status, said } = await cli(cwd, ['check'])
      const lines = said.split('\n')
      const text = lines.join('\n')
      expect(status, text).toBe(place === 'missing' ? 1 : 0)
      if (place === 'missing') {
        const line = json.split('\n').findIndex((row) => row.includes('"place"')) + 1
        expect(text).toContain(path + ', line ' + line)
        expect(text).toContain('No sector or portal named "missing"')
        expect(text).toContain('Set "place" to a sector or portal id in a listed environment3D file.')
      }
    }
    await check('yard')
    await check('gate')
    await check('missing')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
