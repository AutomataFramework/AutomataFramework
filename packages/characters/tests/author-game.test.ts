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

test(
  'a manifest with a mistake elsewhere is still saved in lines that a person can read',
  { timeout: 60000 },
  async () => {
    const project = projectFolder()
    assert.deepEqual(await authorGame3D({ files: { ...files, project }, say() {} }, 'keeper'), {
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
  },
)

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
