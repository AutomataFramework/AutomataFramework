import { hash } from 'node:crypto'
import { assetDigest } from '../../../src/assets/digest.ts'
import { expect, test } from 'bun:test'
import {
  createEngine,
  createAssetServer,
  type AssetServer,
  firstUid,
  type AssetProgress,
  type Loader,
} from '../../../src/index.ts'

const bytes = (text: string) => new TextEncoder().encode(text)
const sha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
const uid = firstUid('sound', 'bell')
const manifest = { assets: [{ id: 'bell', kind: 'sound', path: 'bell.wav', uid, sha256, bytes: 3 }] }

test('a shared file decodes once and reports progress in files and bytes', async () => {
  const released: string[] = []
  const progress: AssetProgress[] = []
  const paths: string[] = []
  const server = createAssetServer({
    manifest,
    read: async (path) => {
      paths.push(path)
      return bytes('abc')
    },
  })
  const loader: Loader<string> = {
    kind: 'sound',
    extensions: ['.wav'],
    read: async (data) => new TextDecoder().decode(data),
    release: (value) => released.push(value),
  }
  server.add(loader)
  const bell = server.load<string>('bell')
  expect(bell).toMatchObject({ id: 'bell', uid, sha256, kind: 'sound' })
  expect(server.state(bell)).toBe('waiting')
  expect(() => server.get(bell)).toThrow('not ready')
  const stop = server.onProgress((value) => progress.push(value))
  const same = server.load<string>('bell')
  expect(same).toBe(bell)
  const group = server.loadGroup('room', { bell })
  await Promise.resolve()
  expect(server.state(bell)).toBe('loading')
  expect(await group).toEqual({ bell: 'abc' })
  expect(server.get(bell)).toBe('abc')
  expect(paths).toEqual(['bell.wav'])
  expect(progress).toEqual(
    [0, 1].map((loaded) => ({ group: 'room', loaded, total: 1, bytesLoaded: loaded * 3, bytesTotal: 3 })),
  )
  stop()
  server.release(bell)
  expect(released).toEqual([])
  server.destroy()
  server.destroy()
  expect(released).toEqual(['abc'])
  expect(() => server.load('bell')).toThrow('destroyed')
})

test('a failed switch keeps the old group live and cancels unfinished siblings', async () => {
  const cancelled: string[] = []
  const server = createAssetServer({
    read: async (path, signal) => {
      if (path === 'missing') throw Error(path)
      if (path === 'slow')
        return new Promise<Uint8Array>((_, reject) =>
          signal.addEventListener('abort', () => {
            cancelled.push(path)
            reject(signal.reason)
          }),
        )
      return bytes(path)
    },
  })
  const old = server.load<Uint8Array>('kept')
  const current = await server.ready(old)
  const group = { again: server.load('kept'), slow: server.load('slow'), bad: server.load('missing') }
  await expect(server.loadGroup('next', group)).rejects.toThrow('missing')
  expect(cancelled).toEqual(['slow'])
  expect(server.get(old)).toBe(current)
  expect(() => server.get(group.bad)).toThrow('released')
  server.destroy()
})

test('development verifies the digest before decode and production needs no secure context', async () => {
  for (const development of [true, false]) {
    const server = createAssetServer({ manifest, development, read: async () => bytes('abd') })
    const file = server.load('bell')
    if (development) {
      // oxlint-disable-next-line no-await-in-loop -- exercise each mode in isolation.
      await expect(server.ready(file)).rejects.toThrow('SHA-256')
      expect(server.state(file)).toBe('failed')
    } else {
      // oxlint-disable-next-line no-await-in-loop -- exercise each mode in isolation.
      expect(await server.ready(file)).toEqual(bytes('abd'))
    }
    server.destroy()
  }
})

test('a loader owns its dependencies and a circular dependency fails instead of waiting forever', async () => {
  const server = createAssetServer({ read: async (path) => bytes(path) })
  const released: string[] = []
  server.add({
    kind: 'text',
    extensions: ['txt'],
    read: async (data) => new TextDecoder().decode(data),
    release: (value) => released.push(String(value)),
  })
  server.add({
    kind: 'link',
    extensions: ['link'],
    read: async (data, context) =>
      context.load(new TextDecoder().decode(data) === 'cycle.link' ? 'cycle.link' : 'name.txt'),
  })
  const link = server.load('first.link')
  expect(await server.ready(link)).toBe('name.txt')
  server.release(link)
  expect(released).toEqual(['name.txt'])
  await expect(server.ready(server.load('cycle.link'))).rejects.toThrow('Circular')
  server.destroy()
})

test('development checks the same bytes as the CLI across block boundaries', () => {
  for (const size of [0, 1, 55, 56, 63, 64, 65, 119, 120, 128, 1024, 1000000]) {
    const view = Uint8Array.from({ length: size + 3 }, (_, index) => index % 251).subarray(3)
    expect(assetDigest(view)).toBe(hash('sha256', view))
  }
})

test('extensionless ids stay raw even when they name a registered extension', async () => {
  const server = createAssetServer({ read: async (path) => bytes(path) })
  server.add({ kind: 'sound', extensions: ['wav'], read: async () => 'decoded' })
  try {
    expect(await server.ready(server.load('wav'))).toEqual(bytes('wav'))
    expect(await server.ready(server.load('folder.wav/wav'))).toEqual(bytes('folder.wav/wav'))
    expect(await server.ready(server.load('bell.WAV'))).toBe('decoded')
  } finally {
    server.destroy()
  }
})

test('modules can load assets until the plan is destroyed', async () => {
  let server: AssetServer
  const { plan } = await createEngine()
    .add({
      name: 'pictures',
      build() {},
      async load({ assets }) {
        server = assets
        expect(await assets.ready(assets.load('yard'))).toEqual(bytes('yard'))
      },
    })
    .build({ read: async (path) => bytes(path) })
  expect(await server!.ready(server!.load('hall'))).toEqual(bytes('hall'))
  plan.destroy()
  expect(() => server.load('gate')).toThrow('destroyed')
})
