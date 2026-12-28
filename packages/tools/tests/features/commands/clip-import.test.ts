import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, mcp, templateGame } from '../../lib/tools.ts'
import { args, output, project } from '../../../../world-builder/tests/clip-import/walk.ts'
import { body, fixture } from '../../../../world-builder/tests/clip-import/engines.ts'

test('clip import and clip_import write the same playable, checked game files', async () => {
  const cwd = templateGame()
  try {
    const path = (name: string) => join(cwd, name)
    const modules = path('node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    for (const name of ['core', '3d', 'world-builder'])
      symlinkSync(join(import.meta.dirname, '../../../..', name), join(modules, name), 'junction')
    const manifest = JSON.parse(readFileSync(path('public/automata.json'), 'utf8'))
    const game = project(body(args.template))
    const listed = JSON.parse(new TextDecoder().decode(game['public/automata.json']))
    manifest.content.push(...listed.content)
    manifest.assets.push(...listed.assets)
    for (const [name, bytes] of Object.entries(game)) writeFileSync(path(name), bytes)
    writeFileSync(path('public/automata.json'), JSON.stringify(manifest))
    const result = await cli(cwd, [
      'clip',
      'import',
      args.file,
      '--map',
      args.map,
      '--credit',
      args.credit,
      '--template',
      args.template,
      '--id',
      args.id,
      '--frames',
      args.frames,
      '--loop',
    ])
    expect(result.code, result.said).toBe(0)
    const bytes = readFileSync(fixture)
    expect(readFileSync(path(output)).equals(bytes)).toBe(true)
    const second = await mcp(cwd, 'clip_import', args)
    expect(second.error, second.said).toBe(false)
    expect(readFileSync(path(output)).equals(bytes)).toBe(true)
    const check = await cli(cwd, ['check'])
    expect(check.code, check.said).toBe(0)
    writeFileSync(path('public/models/clips/unlisted.glb'), bytes)
    expect((await cli(cwd, ['check'])).code).toBe(1)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)
