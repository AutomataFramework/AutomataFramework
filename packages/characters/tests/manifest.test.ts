import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryFolder, type Manifest } from '@automataframework/core'
import { saveFigures } from '../src/recipe-files/manifest.ts'

const file = 'automata.json'
const locks = '.automata/figure-author'
const jsonBytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value))
const original = jsonBytes({ name: 'Figures', content: [] })

test('simultaneous manifest updates keep every row once across independent folder handles', async () => {
  const project = memoryFolder({ [file]: original })
  const names = ['watchman', 'keeper', 'guard', 'pilot', 'driver', 'cook', 'baker', 'archer']
  await Promise.all(names.map((name) => saveFigures({ ...project }, [name, 'shared'])))
  const saved = JSON.parse(new TextDecoder().decode(await project.read(file))) as Manifest
  assert.equal(saved.name, 'Figures')
  const expected = ['archer', 'baker', 'cook', 'driver', 'guard', 'keeper', 'pilot', 'shared', 'watchman']
  assert.deepEqual(
    saved.content.map(({ id }) => id),
    expected.map((name) => name + '-figure'),
  )
  assert.deepEqual(
    saved.assets?.map(({ id }) => id),
    expected.map((name) => name + '-body'),
  )
  assert.deepEqual(
    (await project.list('')).map(({ path }) => path),
    [file],
  )
})

test('only authored slots change when earlier figures and models sort after new ones', async () => {
  const settings = {
    format: 2,
    id: 'game',
    name: 'Figures',
    size: [320, 180],
    languages: ['en'],
    start: 'menu',
    extensions: [],
    overrides: { mobile: { name: 'Small' } },
  }
  const recipe = { kind: 'appearance3D', id: 'watchman', path: 'content/watchman.json', episode: 'intro' }
  const scene = { kind: 'scene3D', id: 'yard', path: 'yard.json' }
  const model = { kind: 'model3D', id: 'crate', path: 'models/crate.glb', bytes: 123 }
  const image = { kind: 'image', id: 'sky', path: 'sky.png' }
  const figure = { kind: 'figure3D', id: 'watchman-figure', path: 'built/watchman.json' }
  const body = { kind: 'model3D', id: 'watchman-body', path: 'built/watchman.glb', role: 'figure' }
  const project = memoryFolder({
    [file]: jsonBytes({ ...settings, content: [recipe, figure, scene], assets: [model, body, image] }),
  })
  await saveFigures(project, ['keeper'])
  const { content, assets, ...rest } = JSON.parse(new TextDecoder().decode(await project.read(file)))
  assert.deepEqual(rest, settings)
  assert.equal(content[1].id, 'keeper-figure')
  assert.equal(assets[1].id, 'keeper-body')
  assert.deepEqual([content[0], ...content.slice(2)], [recipe, scene, figure])
  assert.deepEqual([assets[0], ...assets.slice(2)], [model, image, body])
})

test('transient Windows reads and replacements retry while the original manifest stays readable', async () => {
  const project = memoryFolder({ [file]: original })
  const failures = ['EPERM', 'EACCES', 'EBUSY']
  const reads = [...failures]
  await saveFigures(
    {
      ...project,
      async read(path) {
        const code = path === file && reads.shift()
        if (code) throw Object.assign(Error(code), { code })
        return project.read(path)
      },
      async writeWhole(path, bytes) {
        if (path === file) {
          assert.deepEqual(await project.read(file), original)
          const code = failures.shift()
          if (code) throw Object.assign(Error(code), { code })
        }
        await project.writeWhole(path, bytes)
      },
    },
    ['keeper'],
  )
  assert.deepEqual(reads, [])
  assert.deepEqual(failures, [])
  assert.equal(JSON.parse(new TextDecoder().decode(await project.read(file))).content[0].id, 'keeper-figure')
})

test('a writer renews its timestamp after yielding to a lower-sorting claim', async () => {
  const project = memoryFolder({ [file]: original, [locks + '/-first.lock']: jsonBytes({ at: Date.now() - 60000 }) })
  const timestamps: number[] = []
  await saveFigures(
    {
      ...project,
      async writeWhole(path, bytes) {
        if (path.endsWith('.lock')) timestamps.push(JSON.parse(new TextDecoder().decode(bytes)).at)
        await project.writeWhole(path, bytes)
      },
    },
    ['keeper'],
  )
  assert.equal(timestamps.length, 2)
  const [firstAt, secondAt] = timestamps
  assert.ok(secondAt! > firstAt!)
  assert.equal(JSON.parse(new TextDecoder().decode(await project.read(file))).content[0].id, 'keeper-figure')
  assert.deepEqual(await project.list(locks), [])
})

test('a stale claim expires without blocking another writer', async () => {
  const project = memoryFolder({ [file]: original, [locks + '/old.lock']: jsonBytes({ at: Date.now() - 60000 }) })
  await saveFigures(project, ['keeper'])
  assert.deepEqual(await project.list(locks), [])
  assert.equal(JSON.parse(new TextDecoder().decode(await project.read(file))).content[0].id, 'keeper-figure')
})

test('a cleanup failure only surfaces when the manifest update succeeded', async () => {
  const project = memoryFolder({ [file]: original })
  const cleanup = Error('Cannot remove claim')
  const remove = async () => {
    throw cleanup
  }
  const primary = Error('Cannot read manifest')
  const read = async () => {
    throw primary
  }
  await assert.rejects(saveFigures({ ...project, remove }, ['keeper']), cleanup)
  await assert.rejects(saveFigures({ ...memoryFolder(), read, remove }, ['keeper']), primary)
})

test('a failed replacement leaves the original intact and releases the lock for the next writer', async () => {
  const project = memoryFolder({ [file]: original })
  const failure = Object.assign(Error('Disk full'), { code: 'ENOSPC' })
  const broken = {
    ...project,
    async writeWhole(path: string, bytes: Uint8Array) {
      if (path === file) throw failure
      await project.writeWhole(path, bytes)
    },
  }
  await assert.rejects(saveFigures(broken, ['keeper']), failure)
  assert.deepEqual(await project.read(file), original)
  assert.deepEqual(
    (await project.list('')).map(({ path }) => path),
    [file],
  )
  await saveFigures(project, ['watchman'])
  assert.equal(JSON.parse(new TextDecoder().decode(await project.read(file))).content[0].id, 'watchman-figure')
})
