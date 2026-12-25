import { expect, spyOn, test } from 'bun:test'
import { createAssetServer, firstUid } from '../../../src/index.ts'

const uid = firstUid('level', 'yard')
const other = firstUid('level', 'hall')
const path = 'yard.json'
const key = 'levels/yard.json'
const manifest = { assets: [], content: [{ id: 'yard', kind: 'level', path, uid }] }
const bytes = (value: string) => new TextEncoder().encode(JSON.stringify({ uid: value }))

test.each([true, false])('a moved file loads once by id and uid with one repair warning', async (replaced) => {
  const reads: string[] = []
  const requests: string[] = []
  const assets = createAssetServer({
    manifest,
    development: true,
    async read(file) {
      reads.push(file)
      if (file === key) return bytes(uid)
      if (replaced) return bytes(other)
      throw Error('missing')
    },
  })
  assets.locate(async (name) => {
    requests.push(name)
    return key
  })
  const warning = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const handle = assets.load(uid)
    const same = assets.load('yard')
    expect(handle).toBe(same)
    expect(handle).toMatchObject({ id: 'yard', uid })
    assets.release(handle)
    expect(await assets.ready(same)).toEqual({ uid })
    expect(requests).toEqual([uid])
    expect(reads).toEqual([path, key])
    expect(warning).toHaveBeenCalledTimes(1)
    expect(warning.mock.calls[0]?.[0]).toContain('from yard.json to levels/yard.json')
    expect(warning.mock.calls[0]?.[0]).toContain('automata check --write')
    assets.release(same)
    expect(() => assets.get(handle)).toThrow('released')
  } finally {
    warning.mockRestore()
  }
})

test('a stale lookup cannot redirect again or load a different uid', async () => {
  const assets = createAssetServer({ manifest, development: true, read: async () => bytes(other) })
  let calls = 0
  assets.locate(async () => {
    calls++
    return key
  })
  await expect(assets.ready(assets.load(uid))).rejects.toThrow(uid)
  expect(calls).toBe(1)
  expect(() => assets.load(other)).toThrow('Unknown asset')
})

test('production preserves the read error and never asks for a new key', async () => {
  const assets = createAssetServer({
    manifest,
    development: false,
    read: async () => {
      throw Error('missing')
    },
  })
  let calls = 0
  assets.locate(async () => {
    calls++
    return key
  })
  await expect(assets.ready(assets.load(uid))).rejects.toThrow('missing')
  expect(calls).toBe(0)
})

test.each([{}, { uid: other }])('a custom locator must return JSON with the requested uid (%j)', async (file) => {
  const assets = createAssetServer({
    manifest: { assets: [], content: [{ id: 'yard', kind: 'level', path: 'yard.data', uid }] },
    development: true,
    async read(name) {
      if (name !== key) throw Error('missing')
      return new TextEncoder().encode(JSON.stringify(file))
    },
  })
  assets.locate(async () => key)
  await expect(assets.ready(assets.load(uid))).rejects.toThrow(uid)
})
