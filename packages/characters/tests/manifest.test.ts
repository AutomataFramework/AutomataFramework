import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryFolder, type Manifest } from '@automataframework/core'
import { saveFigures } from '../src/recipe-files/manifest.ts'

const file = 'automata.json'
const original = new TextEncoder().encode(JSON.stringify({ name: 'Figures', content: [] }))

test('simultaneous manifest updates keep every row once across independent folder handles', async () => {
  const project = memoryFolder({ [file]: original })
  const names = ['archer', 'baker', 'cook', 'driver', 'guard', 'keeper']
  await Promise.all(names.map((name) => saveFigures({ ...project }, [name, 'shared'])))
  const saved = JSON.parse(new TextDecoder().decode(await project.read(file))) as Manifest
  assert.equal(saved.name, 'Figures')
  const expected = [...names, 'shared']
  assert.deepEqual(
    saved.content.map(({ id }) => id).toSorted(),
    expected.map((name) => name + '-figure'),
  )
  assert.deepEqual(
    saved.assets?.map(({ id }) => id).toSorted(),
    expected.map((name) => name + '-body'),
  )
  assert.deepEqual(
    (await project.list('')).map(({ path }) => path),
    [file],
  )
})

test('transient Windows replacement failures retry while the original manifest stays readable', async () => {
  const project = memoryFolder({ [file]: original })
  const failures = ['EPERM', 'EBUSY']
  await saveFigures(
    {
      ...project,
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
  assert.deepEqual(failures, [])
  assert.equal(JSON.parse(new TextDecoder().decode(await project.read(file))).content[0].id, 'keeper-figure')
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
