import { modelProblems, scenesFor } from '../../../src/check-models/models.ts'
import { afterEach, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cli, mcp, templateGame } from '../../lib/tools.ts'
import { bendy } from '../../../../3d/tests/lib/figure-fixture.ts'
import { glb } from '../../../../3d/tests/lib/glb.ts'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function game() {
  const root = templateGame()
  roots.push(root)
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(resolve(import.meta.dirname, '../../../../3d'), join(modules, '3d'), 'junction')
  const folder = join(root, 'public')
  const path = join(folder, 'automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.assets.push({ id: 'body', kind: 'model3D', path: 'bendy.glb', role: 'figure' })
  manifest.content.push({ id: 'hero', kind: 'figure3D', path: 'content/hero.json' })
  writeFileSync(path, JSON.stringify(manifest))
  const figure = (extra: object) =>
    writeFileSync(
      join(folder, 'content/hero.json'),
      JSON.stringify({ format: 1, kind: 'figure3D', id: 'hero', model: 'body', ...extra }),
    )
  figure({})
  const model = join(folder, 'bendy.glb')
  writeFileSync(model, glb(bendy()))
  return { root, model, figure, baked: join(folder, 'bendy.splat.glb') }
}
test('bake: command line writes once and leaves unchanged files alone', async () => {
  const { root, baked } = game()
  expect(await cli(root, ['bake'])).toEqual({ code: 0, said: 'Baked hero: 20,000 splats into bendy.splat.glb.' })
  const before = readFileSync(baked),
    time = statSync(baked).mtimeMs
  expect(await cli(root, ['bake', 'hero'])).toEqual({ code: 0, said: 'hero is already baked.' })
  expect(statSync(baked).mtimeMs).toBe(time)
  expect(readFileSync(baked)).toEqual(before)
})
test('bake: MCP selects a figure by id', async () => {
  const { root, baked } = game()
  expect((await mcp(root, 'bake_figures', { id: 'unknown' })).error).toBe(true)
  expect(existsSync(baked)).toBe(false)
  expect((await mcp(root, 'bake_figures', { id: 'hero' })).said).toContain('Baked hero:')
})
for (const [skin, texture] of [
  [false, true],
  [true, false],
  [false, false],
])
  test('BAKE-12 reports each missing input once, skin ' + skin + ' texture ' + texture, async () => {
    const { root, baked, model } = game()
    const input = bendy()
    if (!skin) Reflect.deleteProperty(input.source.nodes[0]!, 'skin')
    if (!texture) Reflect.deleteProperty(input.source.meshes[0]!.primitives[0]!, 'material')
    writeFileSync(model, glb(input))
    for (const command of ['check', 'bake']) {
      // oxlint-disable-next-line no-await-in-loop
      const { code, said } = await cli(root, [command])
      expect(code, said).toBe(1)
      expect(said).toContain('public/bendy.glb')
      expect(said.split('bendy.glb has no skin, so the figure cannot move. Export it with its armature.')).toHaveLength(
        skin ? 1 : 2,
      )
      expect(
        said.split(
          'bendy.glb has no texture, so its splats would have no colour. Export it with its base colour texture.',
        ),
      ).toHaveLength(texture ? 1 : 2)
      expect(existsSync(baked)).toBe(false)
    }
  })
test('BAKE-13 check detects missing, stale and edited output until rebaked', async () => {
  const { root, baked, model, figure } = game()
  expect(existsSync(baked)).toBe(false)
  expect((await cli(root, ['check'])).code).toBe(0)
  expect((await cli(root, ['bake'])).code).toBe(0)
  expect(existsSync(baked)).toBe(true)
  rmSync(baked)
  figure({ surface: 'splat' })
  async function repair(reason: string, sourceChanged = false) {
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(1)
    expect(result.said).toContain('public/bendy.splat.glb')
    expect(result.said).toContain('bendy.splat.glb ' + reason)
    const made = await cli(root, ['bake'])
    expect(made.code, made.said).toBe(0)
    if (sourceChanged) {
      const stale = await cli(root, ['check'])
      expect(stale.code).toBe(1)
      expect(stale.said).toContain('SHA-256 does not match bendy.glb')
      expect(stale.said).toContain('Byte count does not match bendy.glb')
      const accepted = await cli(root, ['check', '--write'])
      expect(accepted.code, accepted.said).toBe(0)
    }
    const good = await cli(root, ['check'])
    expect(good.code, good.said).toBe(0)
  }
  await repair('is not there.')
  const old = 'was baked from an older bendy.glb or older settings.'
  const input = bendy()
  Object.assign(input.source.asset, { generator: 'export' })
  writeFileSync(model, glb(input))
  await repair(old, true)
  figure({ surface: 'splat', bake: { seed: 2 } })
  await repair(old)
  figure({ surface: 'splat', bake: { seed: 2 }, rig: { joints: { head: 'crown', hand_l: 'head' } } })
  await repair(old)
  const bytes = readFileSync(baked)
  bytes[bytes.length - 1] = bytes.at(-1)! ^ 1
  writeFileSync(baked, bytes)
  await repair('was changed by hand.')
})
test('BAKE-14 check --fix restores the bake command and MCP tool', async () => {
  const root = templateGame()
  roots.push(root)
  const path = join(root, '.agents/skills/use-the-tools/SKILL.md')
  writeFileSync(path, 'changed')
  expect((await cli(root, ['check', '--fix'])).code).toBe(0)
  expect(readFileSync(path, 'utf8')).toContain('| `npm run bake` | `bake_figures` |')
})

for (const invalidFirst of [true, false])
  test('bake validates the whole batch before writing, invalid figure first: ' + invalidFirst, async () => {
    const { root, baked } = game()
    const folder = join(root, 'public')
    const path = join(folder, 'automata.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.assets.push({ id: 'other', kind: 'model3D', path: 'other.glb' })
    const entry = { id: 'second', kind: 'figure3D', path: 'content/second.json' }
    if (invalidFirst) manifest.content.unshift(entry)
    else manifest.content.push(entry)
    writeFileSync(path, JSON.stringify(manifest))
    writeFileSync(
      join(folder, entry.path),
      JSON.stringify({ format: 1, id: entry.id, kind: entry.kind, model: 'other' }),
    )
    const input = bendy()
    Reflect.deleteProperty(input.source.meshes[0]!.primitives[0]!, 'material')
    writeFileSync(join(folder, 'other.glb'), glb(input))
    const result = await cli(root, ['bake'])
    expect(result.code).toBe(1)
    expect(result.said).toContain('other.glb has no texture')
    expect(result.said).not.toContain('Baked hero')
    expect(existsSync(baked)).toBe(false)
    expect(existsSync(join(folder, 'other.splat.glb'))).toBe(false)
  })

test('direct scene checks tolerate missing plain splat sources', async () => {
  const { root } = game()
  const manifest = JSON.parse(readFileSync(join(root, 'public/automata.json'), 'utf8'))
  manifest.content = []
  manifest.assets = [{ id: 'statue', kind: 'model3D', path: 'missing.glb', surface: 'splat' }]
  const scenes = await scenesFor(root)
  expect(scenes.problems({ manifest, files: {} })).toEqual([])
})

test('an older 3D reader without a baker still reports missing splats', async () => {
  const root = templateGame()
  roots.push(root)
  const folder = join(root, 'node_modules/@automataframework/3d/src')
  mkdirSync(folder, { recursive: true })
  const scene = pathToFileURL(resolve(import.meta.dirname, '../../../../3d/src/scene.ts'))
  writeFileSync(join(folder, 'scene.ts'), 'export * from ' + JSON.stringify(scene.href))
  const manifest = JSON.parse(readFileSync(join(root, 'public/automata.json'), 'utf8'))
  manifest.assets = [{ id: 'statue', kind: 'model3D', path: 'statue.glb', surface: 'splat' }]
  writeFileSync(join(root, 'public/statue.glb'), glb())
  const problems = await modelProblems(root, manifest, () => 1)
  expect(problems.map((problem) => problem.message)).toEqual(['statue.glb has no splats in it.'])
})

test('A-26a check names a socket with a misspelled rig joint and suggests the mapped name', async () => {
  const { root, figure } = game()
  const grip = {
    id: 'grip',
    joint: 'handRigt',
    position3D: { x: 0, y: 0, z: 0 },
    rotation3D: { x: 0, y: 0, z: 0, w: 1 },
  }
  figure({ format: 2, sockets: [grip] })
  const result = await cli(root, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('content/hero.json')
  expect(result.said).toContain(
    'Socket "grip" on figure "hero" uses unknown joint "handRigt". Closest names: "handRight".',
  )
  figure({ format: 2, sockets: [{ ...grip, joint: 'handRight' }] })
  expect((await cli(root, ['check'])).code).toBe(0)
})
