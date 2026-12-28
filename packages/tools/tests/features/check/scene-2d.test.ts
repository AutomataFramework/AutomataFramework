import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync, rmSync, mkdirSync, symlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { asWritten, cli, templateGame } from '../../lib/tools.ts'

test('check explains a reserved pixel filter in a 2D scene without loading 3D', async () => {
  const game = templateGame()
  try {
    const file = join(game, 'public/content/yard.json')
    const scene = JSON.parse(readFileSync(file, 'utf8'))
    scene.filters = [{ id: 'future', name: 'pixel', on: true, settings: {} }]
    writeFileSync(file, JSON.stringify(scene))
    const result = await cli(game, ['check'])
    expect(result.code, result.said).toBe(0)
    expect(result.said).toContain('The filter "pixel" is reserved and draws nothing yet.')
  } finally {
    rmSync(game, { recursive: true, force: true })
  }
})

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

test('check validates body2D shapes when the game has physics', async () => {
  const game = templateGame()
  try {
    const modules = join(game, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dirname, '../../../../physics'), join(modules, 'physics'), 'junction')
    const file = join(game, 'public/content/yard.json')
    const scene = JSON.parse(readFileSync(file, 'utf8'))
    const shape = { shape: 'circle', radius: 4 }
    scene.objects[0].components = { body2D: { type: 'static', shapes: [shape] } }
    writeFileSync(file, JSON.stringify(scene))
    const valid = await asWritten(game, ['check', '--write'])
    expect(valid.code, valid.said).toBe(0)
    shape.radius = -1
    writeFileSync(file, JSON.stringify(scene))
    const invalid = await asWritten(game, ['check'])
    expect(invalid.code).not.toBe(0)
    expect(invalid.said).toContain('radius')
  } finally {
    rmSync(game, { recursive: true, force: true })
  }
})
