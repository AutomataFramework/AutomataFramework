import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { asWritten, templateGame } from '../../lib/tools.ts'

test('check names unregistered physics components on 2D objects', async () => {
  const game = templateGame()
  try {
    const file = join(game, 'public/content/yard.json')
    const scene = JSON.parse(readFileSync(file, 'utf8'))
    scene.objects[0].components = { body2D: {}, characterController2D: {} }
    writeFileSync(file, JSON.stringify(scene))
    const result = await asWritten(game, ['check'])
    expect(result.code).not.toBe(0)
    expect(result.said).toContain('body2D')
    expect(result.said).toContain('characterController2D')
    expect(result.said).toContain('physicsModule2D')
  } finally {
    rmSync(game, { recursive: true, force: true })
  }
})
