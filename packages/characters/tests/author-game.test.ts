import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryFolder } from '@automataframework/core'
import { authorGame3D } from '../src/authoring/commands.ts'
import { files } from './files.ts'
import { projectBytes } from './figure-input.ts'

function projectFolder() {
  const { name: _name, ...manifest } = JSON.parse(new TextDecoder().decode(projectBytes['automata.json']))
  const content = manifest.content.filter((row: { id: string }) => row.id === 'keeper')
  return memoryFolder({
    ...projectBytes,
    'automata.json': new TextEncoder().encode(JSON.stringify({ ...manifest, content, assets: [] })),
  })
}

test('a transient read failure still leaves a manifest with other mistakes readable', { timeout: 60000 }, async () => {
  const project = projectFolder()
  let busy = true
  const read = async (path: string) => {
    if (busy && path === 'automata.json') {
      busy = false
      throw Object.assign(Error('Busy'), { code: 'EACCES' })
    }
    return project.read(path)
  }
  assert.deepEqual(await authorGame3D({ files: { ...files, project: { ...project, read } }, say() {} }, 'keeper'), {
    ok: true,
    value: null,
  })
  const text = new TextDecoder().decode(await project.read('automata.json'))
  const saved = JSON.parse(text)
  assert.deepEqual(
    saved.content.map((row: { id: string }) => row.id),
    ['keeper', 'keeper-figure'],
  )
  assert.equal(text, JSON.stringify(saved, null, 2) + '\n')
})

test('a stopped write never lists a figure before both files exist', { timeout: 60000 }, async () => {
  const project = projectFolder()
  const before = await project.read('automata.json')
  project.stopAfter(1)
  const result = await authorGame3D({ files: { ...files, project }, say() {} })
  assert.equal(result.ok, false)
  assert.deepEqual(await project.read('automata.json'), before)
  assert.deepEqual(
    (await project.list('built')).map((entry) => entry.path),
    ['built/keeper.glb'],
  )
})

test('a live claim survives a timeout and the author sees the lock directory', { timeout: 60000 }, async () => {
  const project = projectFolder()
  const lock = '.automata/figure-author/live.lock'
  const bytes = new TextEncoder().encode(JSON.stringify({ at: Date.now() }))
  await project.writeWhole(lock, bytes)
  const result = await authorGame3D({ files: { ...files, project }, say() {} }, 'keeper')
  assert.ok(!result.ok)
  assert.match(result.problems[0]!.message, /Timed out.*\.automata\/figure-author/)
  assert.deepEqual(await project.read(lock), bytes)
  assert.deepEqual(
    (await project.list('.automata/figure-author')).map(({ path }) => path),
    [lock],
  )
})

const names = (rows: { id: string }[]) => rows.map((row) => row.id)

test('concurrent authors keep both figures and models in the game file list', { timeout: 120000 }, async () => {
  const project = memoryFolder(projectBytes)
  const ids = ['keeper', 'watchman']
  const results = await Promise.all(
    ids.map((id) => authorGame3D({ files: { ...files, project: { ...project } }, say() {} }, id)),
  )
  for (const result of results) assert.deepEqual(result, { ok: true, value: null })
  const manifest = JSON.parse(new TextDecoder().decode(await project.read('automata.json')))
  assert.deepEqual(names(manifest.content), ['watchman', 'keeper', 'keeper-figure', 'watchman-figure'])
  assert.deepEqual(names(manifest.assets), ['keeper-body', 'watchman-body'])
  assert.deepEqual(await project.list('.automata/figure-author'), [])
})
