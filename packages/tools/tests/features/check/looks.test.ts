import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
test('automata check requires 3D and any named look in dependencies', async () => {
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
    expect((await check('modern')).said).toContain('needs @automataframework/modern-3d')
    game.dependencies['@automataframework/modern-3d'] = '*'
    expect((await check('modern')).code).toBe(0)
    expect((await check({ preset: 'modern', mood: 'night' })).code).toBe(0)
    expect((await check('test-look')).said).toContain('needs test-look')
    game.dependencies['test-look'] = '*'
    expect((await check('test-look')).code).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
