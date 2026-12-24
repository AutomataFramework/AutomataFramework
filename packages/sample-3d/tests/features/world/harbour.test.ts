import { bakeModel3D } from '@automataframework/3d/bake'
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { sceneKind3D } from '@automataframework/3d/scene'
import { pathsSchema } from '@automataframework/extensions/paths'
import { mapSchema } from '@automataframework/extensions/maps'
import { physicsComponents3D } from '@automataframework/physics'
import { compileEnvironment3D, environmentSchema3D, worldComponents3D } from '@automataframework/worlds'
import { check } from '../../../../tools/src/project/check.ts'
import { makeAssets } from '../../../make-assets.ts'

const root = resolve(import.meta.dirname, '../../..')
const read = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'))

test('G3D-4 the models and sound repeat byte for byte and stay out of git', () => {
  const folder = mkdtempSync(join(tmpdir(), 'splats-'))
  try {
    function build() {
      makeAssets(folder, bakeModel3D)
      return ['models', 'sounds', 'images']
        .flatMap((dir) => readdirSync(join(folder, dir)).map((name) => join(dir, name)))
        .toSorted()
        .map((name) => readFileSync(join(folder, name)))
    }
    const first = build()
    expect(first).toHaveLength(7)
    expect(build()).toEqual(first)
    expect(
      execFileSync('git', ['ls-files', 'public/models', 'public/sounds', 'public/images'], {
        cwd: root,
        encoding: 'utf8',
      }),
    ).toBe('')
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('G3D-5 the checker names a missing extension in a sentence', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'lantern-'))
  try {
    for (const name of ['public', 'messages', 'src', 'package.json', 'index.html', 'vite.config.ts', 'tsconfig.json'])
      cpSync(join(root, name), join(cwd, name), { recursive: true })
    symlinkSync(join(root, 'node_modules'), join(cwd, 'node_modules'), 'junction')
    makeAssets(join(cwd, 'public'), bakeModel3D)
    const run = () => check.run({}, { cwd, env: {}, say: () => {} })
    expect(await run()).toEqual({ ok: true, value: null })
    const manifest = read('public/automata.json')
    manifest.extensions.shift()
    writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify(manifest))
    const result = await run()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.problems.some((problem) => /life.*\.$/.test(problem.message))).toBe(true)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('G3D-6 the harbour supplies a scene, paths and map within forty pieces', () => {
  const file = environmentSchema3D.parse(read('public/content/harbour.json'))
  const built = compileEnvironment3D(file)
  expect(file.sectors.flatMap((sector) => sector.pieces ?? []).length).toBeLessThanOrEqual(40)
  const schema = sceneKind3D({ components: { ...physicsComponents3D, ...worldComponents3D } }).schema
  schema.parse(built.scene)
  const set = schema.parse(read('public/content/harbour-set.json'))
  expect(set.objects.find((item) => item.tags?.includes('shade'))?.region).toBeDefined()
  pathsSchema.parse(built.paths)
  mapSchema.parse(built.map)
})
