import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { coreKinds, writeContent } from '@automataframework/core'
import { builtTemplate, handBuiltGame } from '../../lib/built-game.ts'
import { cli, mcp, templateGame } from '../../lib/tools.ts'

const env = { AUTOMATA_CHROMIUM: process.env['AUTOMATA_CHROMIUM'] }
const png = (file: string): { width: number; height: number } => {
  const bytes = readFileSync(file)
  expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

test('shot: command line: a picture of the built game on a phone, once it reaches the tick', async () => {
  const dir = handBuiltGame()
  const result = await cli(dir, ['shot', '--tick', '30'], env)
  expect(result).toEqual({ code: 0, said: 'Saved a picture of the game on a phone as shots/phone-30.png.' })
  // The phone is 375 by 667 at twice the pixels.
  expect(png(join(dir, 'shots/phone-30.png'))).toEqual({ width: 750, height: 1334 })

  await test.step('Start the lit 2D starter through its first visit and menu', async () => {
    const starter = await builtTemplate({
      'src/main.ts': `import { startGame } from '@automataframework/shell'
import { module2D } from '@automataframework/2d'
import { module3D } from '@automataframework/3d'
import { createLook, vintage } from '@automataframework/3d/look'
import { game } from './game.ts'

startGame({ ...game, modules: [module2D({ scene: 'yard', shading: 'lit' }), module3D({ looks: [createLook(vintage)] })] })
`,
    })
    const shot = await cli(starter, ['shot', '--tick', '30', '--size', 'computer', '--file', 'round1.png'], env)
    expect(shot.code, shot.said).toBe(0)
    expect(png(join(starter, 'round1.png'))).toEqual({ width: 1440, height: 900 })
  })
})

test('shot: MCP: the same picture as a tool, on a computer, under the name given', async () => {
  const dir = handBuiltGame()
  const result = await mcp(dir, 'take_screenshot', { size: 'computer', file: 'look.png' }, env)
  expect(result.error).toBe(false)
  expect(png(join(dir, 'look.png'))).toEqual({ width: 1440, height: 900 })
})

test('shot: a game that is not built yet gets a plain sentence', async () => {
  expect(await cli(templateGame(), ['shot'], env)).toEqual({
    code: 1,
    said: 'dist, line 1: The game is not built yet. Run npm run build, then try again.',
  })
})

test('shot --pipelines records the built starter and lists its canonical file once', async () => {
  const dir = await builtTemplate()
  const read = (path: string) => readFileSync(join(dir, 'public', path), 'utf8')
  const result = await cli(dir, ['shot', '--pipelines'], env)
  expect(result.code, result.said).toBe(0)
  const path = 'config/pipelines.json'
  const text = read(path)
  const data = coreKinds.pipelines.schema.parse(JSON.parse(text))
  expect(data.uid).toBeTruthy()
  expect(data.entries.map(({ geometry }) => geometry)).toEqual(['sprite2D', 'sprite2D'])
  expect(text).toBe(writeContent(coreKinds.pipelines, data))
  expect((await cli(dir, ['shot', '--pipelines'], env)).code).toBe(0)
  expect(read(path)).toBe(text)
  const list = coreKinds.manifest.schema.parse(JSON.parse(read('automata.json')))
  expect(list.content.filter((item) => item.kind === 'pipelines')).toEqual([
    { id: data.id, uid: data.uid, kind: 'pipelines', path },
  ])
  expect((await cli(dir, ['check'], env)).code).toBe(0)
})
