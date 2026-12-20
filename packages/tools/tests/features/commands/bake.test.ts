import { afterEach, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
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
  symlinkSync(resolve(import.meta.dirname, '../../../../3d'), join(modules, '3d'))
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
  async function repair(reason: string) {
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(1)
    expect(result.said).toContain('public/bendy.splat.glb')
    expect(result.said).toContain('bendy.splat.glb ' + reason)
    const made = await cli(root, ['bake'])
    expect(made.code, made.said).toBe(0)
    const good = await cli(root, ['check'])
    expect(good.code, good.said).toBe(0)
  }
  await repair('is not there.')
  const old = 'was baked from an older bendy.glb or older settings.'
  const input = bendy()
  Object.assign(input.source.asset, { generator: 'export' })
  writeFileSync(model, glb(input))
  await repair(old)
  figure({ bake: { seed: 2 } })
  await repair(old)
  figure({ bake: { seed: 2 }, rig: { joints: { head: 'crown', hand_l: 'head' } } })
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
