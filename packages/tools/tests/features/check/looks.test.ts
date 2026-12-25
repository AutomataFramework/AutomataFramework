import { expect, test } from 'bun:test'
import { mkdirSync, symlinkSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
test('automata check accepts all built-in looks with 3D and requires custom look packages', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    async function check(look3D: string | { preset: string; mood: string }) {
      writeFileSync(file, JSON.stringify({ ...manifest, look3D }))
      writeFileSync(path, JSON.stringify(game))
      return cli(root, ['check'])
    }
    expect((await check('plain')).said).toContain('needs @automataframework/3d')
    game.dependencies['@automataframework/3d'] = '*'
    expect((await check('plain')).code).toBe(0)
    expect((await check('automata')).code).toBe(0)
    expect((await check('vintage')).code).toBe(0)
    expect((await check('modern')).code).toBe(0)
    expect((await check({ preset: 'modern', mood: 'night' })).code).toBe(0)
    expect((await check('test-look')).said).toContain('needs test-look')
    game.dependencies['test-look'] = '*'
    expect((await check('test-look')).code).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('automata check notes a scene filter before grade and leaves display filters alone', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const path = join(root, 'package.json')
    const game = JSON.parse(readFileSync(path, 'utf8'))
    game.dependencies['@automataframework/3d'] = '*'
    writeFileSync(path, JSON.stringify(game))
    const modules = join(root, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../3d'), join(modules, '3d'), 'junction')
    const look = JSON.parse(
      readFileSync(join(import.meta.dirname, '../../../../3d/src/look-presets/vintage.json'), 'utf8'),
    )
    manifest.content.push({ id: look.id, uid: look.uid, kind: 'look3D', path: 'content/vintage.json' })
    writeFileSync(file, JSON.stringify(manifest))
    const check = (name: string) => {
      writeFileSync(
        join(root, 'public/content/vintage.json'),
        JSON.stringify({ ...look, filters: [{ id: 'effect', name, settings: {}, on: true }, ...look.filters] }),
      )
      return cli(root, ['check'])
    }
    const scene = await check('custom')
    expect(scene.said).toContain('apply grade before every other scene filter')
    expect(scene.code, scene.said).toBe(0)
    const display = await check('crt')
    expect(display.said).not.toContain('apply grade before')
    expect(display.code, display.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
