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

test('moved assets match the recorded SHA-256 digests of empty, text and binary files', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'live-digests-'))
  const fixtures = [
    ['empty.bin', Buffer.alloc(0), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['yard.txt', Buffer.from('yard\n'), '196204c3dbec044e47e99b66ea694ee8959e992f8772614bbefa88b392df3de1'],
    ['image.bin', Buffer.from([0, 255, 128, 1]), '6509423fd9da5c225d2f8619ffae394b40f9f7686fee55a38c54b1424ac65f46'],
  ] as const
  try {
    const assets = fixtures.map(([file, bytes, sha256]) => {
      writeFileSync(join(folder, file), bytes)
      return { uid: firstUid('asset', file), sha256 }
    })
    writeFileSync(join(folder, 'automata.json'), JSON.stringify({ assets }))
    expect(await Promise.all(assets.map(({ uid }) => findFile(folder, uid)))).toEqual(fixtures.map(([file]) => file))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
