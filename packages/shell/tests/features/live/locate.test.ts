import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { firstUid } from '@automataframework/core'
import { build } from 'vite'
import { liveContent } from '../../../src/live/plugin.ts'
import { findFile } from '../../../src/live/find-file.ts'

test('the dev server finds a move without editing the manifest or guessing between copies', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'live-files-'))
  const uid = 'uid://0000000000001'
  const file = JSON.stringify({ uid })
  const manifest = JSON.stringify({ content: [{ uid, path: 'yard.json' }] })
  try {
    mkdirSync(join(folder, 'levels'))
    writeFileSync(join(folder, 'automata.json'), manifest)
    writeFileSync(join(folder, 'yard.json'), file)
    renameSync(join(folder, 'yard.json'), join(folder, 'levels/yard.json'))
    expect(await findFile(folder, uid)).toBe('levels/yard.json')
    expect(readFileSync(join(folder, 'automata.json'), 'utf8')).toBe(manifest)
    writeFileSync(join(folder, 'copy.json'), file)
    expect(await findFile(folder, uid)).toBeUndefined()
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('production loads by uid without the development lookup', async () => {
  const root = mkdtempSync(join(tmpdir(), 'production-assets-'))
  try {
    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [liveContent()],
      build: {
        lib: {
          entry: join(import.meta.dir, '../../../../core/dist/assets/server.js'),
          formats: ['es'],
          fileName: () => 'assets.mjs',
        },
      },
    })
    const output = join(root, 'dist/assets.mjs')
    const code = readFileSync(output, 'utf8')
    const { createAssetServer } = (await import(pathToFileURL(output).href)) as typeof import('@automataframework/core')
    const uid = firstUid('level', 'yard')
    const assets = createAssetServer({
      manifest: { assets: [], content: [{ uid, id: 'yard', path: 'yard.json', kind: 'level' }] },
      development: true,
      read: async () => {
        throw Error('missing')
      },
    })
    let calls = 0
    assets.locate(async () => {
      calls++
      return 'levels/yard.json'
    })
    const handle = assets.load(uid)
    expect(handle).toBe(assets.load('yard'))
    await expect(assets.ready(handle)).rejects.toThrow('missing')
    expect(calls).toBe(0)
    expect(code).not.toMatch(/\.locate\s*\(|__automataLocate|automata check --write|__automata\/locate/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
