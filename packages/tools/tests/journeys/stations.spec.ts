import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildStarter } from '../../../../scripts/preview.ts'
import { builtTemplate, handBuiltGame } from '../lib/built-game.ts'
import { cli } from '../lib/tools.ts'

function installInspection(cwd: string) {
  const packages = join(cwd, 'node_modules/@automataframework')
  mkdirSync(packages, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../world-builder'), join(packages, 'world-builder'), 'junction')
}

async function run(cwd: string, ...args: string[]) {
  const result = await cli(cwd, args, process.env)
  expect(result.code, result.said).toBe(0)
  return result.said
}

function check(cwd: string, folder: string, ticks: Record<string, number>, sizes: string[], seed: number) {
  const read = (key: string) => {
    const text = readFileSync(join(cwd, folder, key, 'inspect.json'), 'utf8')
    expect(text).toBe(JSON.stringify(JSON.parse(text), null, 2) + '\n')
    return JSON.parse(text)
  }
  const { frames } = read('')
  expect(Object.keys(frames)).toHaveLength(Object.keys(ticks).length * sizes.length)
  for (const [station, tick] of Object.entries(ticks)) {
    for (const size of sizes) {
      const key = station + '/' + size
      const png = readFileSync(join(cwd, folder, key, 'native.png'))
      expect(png.subarray(1, 4).toString()).toBe('PNG')
      expect(frames[key]).toEqual(read(key))
      expect(frames[key]).toEqual({
        station,
        size,
        tick,
        seed,
        screen: expect.any(String),
        hud: expect.any(Object),
        renderer: expect.any(String),
        problems: expect.any(Array),
        picture: createHash('sha256').update(png).digest('hex'),
      })
    }
  }
  return frames
}

const automatic = { start: 60, early: 300, later: 900 }

test('inspect falls back to six idle views of the generated 3D starter', async () => {
  test.setTimeout(600_000)
  const cwd = test.info().outputPath('starter')
  installInspection(cwd)
  await buildStarter(join(cwd, 'dist'), 'template-3d')
  expect(await run(cwd, 'inspect')).toContain('No inspect hook')
  check(cwd, 'shots/inspect', automatic, ['computer', 'phone'], 1)
})

test('automatic stations use the first play and shot accepts an evidence path', async () => {
  test.setTimeout(120_000)
  const cwd = await builtTemplate()
  await run(cwd, 'record', '--name', 'second', '--seed', '87', '--inputs', '[[7,{}]]')
  await run(cwd, 'record', '--name', 'first', '--seed', '32', '--inputs', '[[7,{}]]')
  await run(cwd, 'shot', '--stations', 'auto', '--size', 'computer')
  check(cwd, 'shots/inspect', automatic, ['computer'], 32)
  const path = 'playtests/evidence/x.json'
  mkdirSync(join(cwd, 'playtests/evidence'), { recursive: true })
  copyFileSync(join(cwd, 'plays/first.json'), join(cwd, path))
  await run(cwd, 'shot', '--play', path)
  expect(readFileSync(join(cwd, 'shots/phone-7.png')).subarray(1, 4).toString()).toBe('PNG')
  mkdirSync(join(cwd, 'tests/states'), { recursive: true })
  const state = { format: 1, kind: 'testState', id: 'walk', label: 'Walk', from: { play: 'first', tick: 3 } }
  writeFileSync(join(cwd, 'tests/states/walk.json'), JSON.stringify(state))
  const list = [
    { station: 'before', play: path, tick: 0 },
    { station: 'during', state: 'walk', tick: 2 },
    { station: 'walk', state: 'walk', tick: 9 },
  ]
  await run(cwd, 'shot', '--stations', JSON.stringify(list), '--output', 'steps')
  check(cwd, 'steps', { before: 0, during: 2, walk: 9 }, ['phone'], 32)
})

test('inline and file stations compare by picture and retain errors after capture', async () => {
  const cwd = handBuiltGame()
  installInspection(cwd)
  const list = JSON.stringify([{ station: 'Gate_1', tick: 1 }])
  writeFileSync(join(cwd, 'views.json'), list)
  const scene = (colour: string, message = '') =>
    writeFileSync(
      join(cwd, 'dist/index.html'),
      `
    <body style="background:${colour}"><script>
      window.__automata = {ready:true, state:()=>({tick:1,seed:8}), screen:()=> 'yard', hud:()=>({coins:4})}
      ${message}
    </script>`,
    )
  scene('blue')
  await run(cwd, 'shot', '--stations', list, '--output', 'first')
  const frames = check(cwd, 'first', { Gate_1: 1 }, ['phone'], 8)
  expect(frames['Gate_1/phone']).toMatchObject({ screen: 'yard', hud: { coins: 4 } })
  await run(cwd, 'shot', '--stations', 'views.json', '--output', 'second')
  expect(await run(cwd, 'inspect', 'compare', 'first', 'second')).toBe('No changes.')
  scene('red')
  await run(cwd, 'shot', '--stations', list, '--output', 'third')
  expect(await run(cwd, 'inspect', 'compare', 'first', 'third')).toBe('frames.Gate_1/phone.picture changed')
  scene('red', "console.error('Broken scene')")
  const result = await cli(cwd, ['shot', '--stations', list, '--sizes', 'computer,phone'], process.env)
  expect(result.code).toBe(1)
  expect(result.said).toContain('Broken scene')
  const saved = check(cwd, 'shots/inspect', { Gate_1: 1 }, ['computer', 'phone'], 8)
  expect(saved['Gate_1/phone'].problems[0].level).toBe('error')
})

for (const [failure, html] of [
  ['Missing game data', '<div data-automata="box" role="alert">Missing game data</div>'],
  [
    'State unavailable',
    "<script>window.__automata = { ready: true, state() { throw Error('State unavailable') } }</script>",
  ],
] as const) {
  test('shot saves station evidence when boot fails with ' + failure, async () => {
    const cwd = handBuiltGame()
    writeFileSync(join(cwd, 'dist/index.html'), html)
    const list = JSON.stringify([{ station: 'boot', tick: 1 }])
    const result = await cli(cwd, ['shot', '--stations', list, '--seed', '42'], process.env)
    expect(result.code).toBe(1)
    expect(result.said).toBe(failure)
    const folder = join(cwd, 'shots/inspect')
    const png = readFileSync(join(folder, 'boot/phone/native.png'))
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    const frame = JSON.parse(readFileSync(join(folder, 'boot/phone/inspect.json'), 'utf8'))
    expect(frame).toMatchObject({
      tick: null,
      seed: 42,
      screen: '',
      hud: null,
      problems: [{ level: 'error', source: 'game', message: failure }],
      picture: createHash('sha256').update(png).digest('hex'),
    })
    expect(JSON.parse(readFileSync(join(folder, 'inspect.json'), 'utf8')).frames['boot/phone']).toEqual(frame)
  })
}
