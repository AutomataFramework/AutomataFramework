import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { replayPlay, ticksFromSeconds } from '@automataframework/core'
import { loadCode } from '../../src/game-runner/load.ts'
import type { ColdStep } from '../../src/playtest/coldplay/report.ts'
import { builtTemplate, handBuiltGame } from '../lib/built-game.ts'
import { cli, mcp } from '../lib/tools.ts'

const answer = { goal: 'Reach the yellow square', fault: 'none', feeling: 'curious', next: 'Go left' }
const env = { AUTOMATA_CHROMIUM: process.env['AUTOMATA_CHROMIUM'] }
function blind(text: string): ColdStep {
  expect(text.split('\n')).toHaveLength(1)
  const step = JSON.parse(text)
  expect(Object.keys(step).toSorted()).toEqual(['ask', 'ended', 'frame', 'hud', 'seconds', 'session'])
  return step
}

function critic(cwd: string, first: ColdStep) {
  const folder = join(cwd, dirname(first.frame))
  const read = (name: string) => readFileSync(join(folder, name), 'utf8')
  const { pid } = JSON.parse(read('session.json'))
  const run = (...args: string[]) => cli(cwd, ['playtest', 'coldplay', '--session', first.session, ...args], env)
  async function step(...args: string[]) {
    const result = await run(...args)
    expect(result.code, result.said).toBe(0)
    return blind(result.said)
  }
  const alive = () => {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  }
  async function close() {
    if (alive()) await run('--end', '--reflection', JSON.stringify(answer))
    await expect.poll(alive, { timeout: 8000 }).toBe(false)
  }
  return { folder, read, step, run, close, alive }
}

test('V-5 a blind critic plays the built 2D starter for 90 seconds', async () => {
  const cwd = await builtTemplate()
  const start = await cli(cwd, ['playtest', 'coldplay', '--size', 'computer', '--seed', '7319'], env)
  expect(start.code, start.said).toBe(0)
  const first = blind(start.said)
  const { step, run, folder, read, close, alive } = critic(cwd, first)
  try {
    expect(first).toMatchObject({ seconds: 0, ask: null, ended: false })
    const enter = () => step('--key', 'Enter', '--milliseconds', '250')
    expect((await enter()).seconds).toBe(0)
    expect((await enter()).seconds).toBe(0)
    expect((await enter()).seconds).toBeGreaterThan(0)
    const right = ['--key', 'ArrowRight', '--milliseconds', '21000']
    const due = await step(...right)
    expect(due).toMatchObject({ ask: 'checkpoint', seconds: 20, ended: false })
    const before = readdirSync(folder)
    expect(await run(...right)).toMatchObject({ code: 1, said: expect.stringContaining('--reflection') })
    expect((await run('--reflection', '{}', ...right)).code).toBe(1)
    expect(readdirSync(folder)).toEqual(before)
    const reflect = ['--reflection', JSON.stringify(answer)]
    expect(await step(...reflect)).toEqual({ ...due, ask: null })
    const left = ['--key', 'ArrowLeft', '--milliseconds', '21000']
    expect(await step(...left)).toMatchObject({ ask: 'checkpoint', seconds: 40 })
    expect(await step(...reflect, ...right)).toMatchObject({ ask: 'checkpoint', seconds: 60 })
    expect(await step(...reflect, ...left)).toMatchObject({ ask: 'checkpoint', seconds: 80 })
    const last = await step(...reflect, ...right)
    expect(last).toMatchObject({ ended: true, seconds: 90, ask: null })
    await expect.poll(alive, { timeout: 8000 }).toBe(false)
    const report = JSON.parse(read('coldplay.json'))
    const play = JSON.parse(read('play.json'))
    expect(report).toMatchObject({ seed: 7319, play })
    expect(report.frames.at(-1)).toEqual(last)
    expect(report.inputs).toHaveLength(8)
    expect(report.reflections).toHaveLength(4)
    for (const { frame } of report.frames) {
      const bytes = readFileSync(join(cwd, frame))
      expect(bytes.subarray(1, 4).toString()).toBe('PNG')
      expect(bytes.readUInt32BE(16)).toBe(1440)
    }
    expect(read('coldplay.md').split(answer.goal)).toHaveLength(5)
    expect(read('coldplay.md')).toContain('0004.png')
    expect(play.end.tick).toBe(ticksFromSeconds(90))
    const loaded = await loadCode(cwd)
    if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
    using host = loaded.value.host
    expect(replayPlay(loaded.value.game, play, host).same).toBe(true)
  } finally {
    await close()
  }
})

test('a phone tap reaches a failure once and MCP ends the paused session', async () => {
  const cwd = handBuiltGame()
  writeFileSync(
    join(cwd, 'dist/index.html'),
    `<button style="width:100%;height:200px">Try</button><script>
    let tick = 0
    document.querySelector('button').onclick = () => tick++
    window.__automata = {ready:true, state:()=>({tick,outcome:tick?'lose':null,secret:'hidden'}),
      hud:()=>({values:['Try again']})}
  </script>`,
  )
  const start = await mcp(cwd, 'playtest_coldplay', {}, env)
  expect(start.error, start.said).toBe(false)
  const first = blind(start.said)
  const { step, read, run, close } = critic(cwd, first)
  try {
    expect(readFileSync(join(cwd, first.frame)).readUInt32BE(16)).toBe(375)
    const failed = await step('--tap', '187,100')
    expect(failed).toMatchObject({ ask: 'failure', hud: ['Try again'] })
    expect((await run('--end')).code).toBe(1)
    const next = await step(
      '--reflection',
      JSON.stringify({ ...answer, fault: 'the game' }),
      '--key',
      'ArrowLeft',
      '--milliseconds',
      '100',
    )
    expect(next.ask).toBeNull()
    const end = await mcp(cwd, 'playtest_coldplay', { session: first.session, end: true }, env)
    expect(blind(end.said).ended).toBe(true)
    expect(read('coldplay.md')).toContain('play.json --tick 1')
  } finally {
    await close()
  }
})

test('an end screen at a checkpoint requires both answers and keeps the failed play after a restart', async () => {
  const cwd = handBuiltGame()
  const checkpoint = ticksFromSeconds(20)
  writeFileSync(
    join(cwd, 'dist/index.html'),
    `<script>
    let tick = 0
    window.onkeydown = () => tick = tick ? 0 : ${checkpoint}
    window.__automata = {ready:true, state:()=>({tick}), screen:()=>tick?'end':'play'}
  </script>`,
  )
  const first = blind((await cli(cwd, ['playtest', 'coldplay'], env)).said)
  const { step, read, run, close } = critic(cwd, first)
  try {
    const hold = ['--key', 'Enter', '--milliseconds', '50']
    const failed = await step(...hold)
    expect(failed).toMatchObject({ seconds: 20, ask: 'failure' })
    const due = await step('--reflection', JSON.stringify({ ...answer, fault: 'the game' }))
    expect(due).toEqual({ ...failed, ask: 'checkpoint' })
    expect((await run(...hold)).code).toBe(1)
    expect(await step('--reflection', JSON.stringify(answer), ...hold)).toMatchObject({ seconds: 20, ask: null })
    expect((await step('--end')).ended).toBe(true)
    const report = JSON.parse(read('coldplay.json'))
    const replay = report.reflections[0].play
    expect(read('coldplay.md')).toContain(`--play ${replay} --tick ${checkpoint}`)
    expect(JSON.parse(readFileSync(join(cwd, replay), 'utf8')).end.tick).toBe(checkpoint)
    expect(report.play.end.tick).toBe(0)
  } finally {
    await close()
  }
})

test('a win screen and a winning outcome on the end screen need no failure reflection', async () => {
  const cwd = handBuiltGame()
  writeFileSync(
    join(cwd, 'dist/index.html'),
    `<script>
    let tick = 0
    window.onkeydown = () => tick++
    const screen = () => ['play','win','end'][tick]
    window.__automata = {ready:true, state:()=>({tick,outcome:tick===2?'win':null}),
      screen, hud:()=>({values:[screen()]})}
  </script>`,
  )
  const first = blind((await cli(cwd, ['playtest', 'coldplay'], env)).said)
  const { step, close } = critic(cwd, first)
  try {
    const enter = () => step('--key', 'Enter', '--milliseconds', '50')
    expect(await enter()).toMatchObject({ ask: null, hud: ['win'] })
    expect(await enter()).toMatchObject({ ask: null, hud: ['end'] })
    expect((await step('--end')).ended).toBe(true)
  } finally {
    await close()
  }
})

test('an unknown key leaves the session playable and preserves the report', async () => {
  const cwd = handBuiltGame()
  const first = blind((await cli(cwd, ['playtest', 'coldplay'], env)).said)
  const { step, run, read, close } = critic(cwd, first)
  try {
    const before = await step('--key', 'ArrowLeft', '--milliseconds', '50')
    await step('--reflection', JSON.stringify(answer))
    const refused = await run('--key', 'Right', '--milliseconds', '50')
    expect(refused).toMatchObject({ code: 1, said: expect.stringMatching(/Unknown key.*Right/) })
    const after = await step('--key', 'ArrowRight', '--milliseconds', '50')
    expect((await step('--end')).ended).toBe(true)
    expect(JSON.parse(read('coldplay.json'))).toMatchObject({
      frames: [first, before, after],
      inputs: [{ key: 'ArrowLeft' }, { key: 'ArrowRight' }],
      reflections: [{ ...answer, frame: before.frame }],
    })
  } finally {
    await close()
  }
})
