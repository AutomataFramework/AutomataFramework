import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Play } from '@automataframework/core'
import { z } from 'zod'
import { problem } from '../game-browser/problems.ts'
import { reach } from '../game-browser/enter.ts'
import { isSoftware, openGame } from '../game-browser/open.ts'
import { fail, ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'
import { notBuilt, prepare, source } from './shot.ts'

type Stats = {
  renderer?: string
  fps: number
  lowest: number
  updateMs: number
  drawMs: number
  renderMs: number
  calls: Record<string, number>
}

const floor = 30
const parts = {
  updateMs: "the game's update",
  drawMs: "the game's draw calls",
  renderMs: 'putting the picture on the screen',
} as const

// The frame counter counts each kind of draw call; a person knows them by the function they called.
const callNames: Record<string, string> = {
  sprite: 'drawSprite2D',
  rect: 'drawRect2D',
  circle: 'drawCircle2D',
  line: 'drawLine2D',
  text: 'drawText2D',
}

/** The part that took longest on average, and the draw call made most, in plain words. */
export function costliest(samples: Stats[]): string {
  const mean = (key: keyof typeof parts): number => samples.reduce((sum, s) => sum + s[key], 0) / (samples.length || 1)
  const part = (Object.keys(parts) as (keyof typeof parts)[]).toSorted((a, b) => mean(b) - mean(a))[0] ?? 'drawMs'
  const calls: Record<string, number> = {}
  for (const s of samples) for (const [name, n] of Object.entries(s.calls)) calls[name] = Math.max(calls[name] ?? 0, n)
  const [call, count] = Object.entries(calls).toSorted(([, a], [, b]) => b - a)[0] ?? []
  const most = call ? `, with ${count} ${callNames[call] ?? call} calls a frame` : ''
  return `${parts[part]} (${mean(part).toFixed(1)} ms a frame${most})`
}

/** The first kept play, when there is one: what a person did is the load the game is measured under. */
function firstPlay(cwd: string): Play | null {
  const dir = join(cwd, 'plays')
  if (!existsSync(dir)) return null
  const name = readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .toSorted()[0]
  if (!name) return null
  try {
    return JSON.parse(readFileSync(join(dir, name), 'utf8')) as Play
  } catch {
    return null
  }
}

const input = z.object({
  ...source,
  seconds: z.coerce.number().int().min(3).max(60).default(10).describe('How long to watch the game.'),
})

export const smooth = {
  summary: 'Check the game stays smooth on a slow phone: at least 30 frames a second.',
  input,
  async run(options: z.infer<typeof input>, io: Io) {
    if (!existsSync(join(io.cwd, 'dist', options.route ? '' : 'index.html'))) return notBuilt
    const prepared = await prepare(io, options)
    if (!prepared.ok) return prepared
    const replay = prepared.value
    const opened = await openGame(io.cwd, io.env, io.say, {
      size: 'phone',
      slowCpu: 4,
      route: options.route,
      seed: replay?.seed,
    })
    try {
      const problems = await reach(opened, replay, 1, replay ? undefined : firstPlay(io.cwd)?.runs)
      await opened.readCard()
      problems.push(...opened.errors())
      if (problems.length) return fail(problems)
      if (replay) await opened.page.clock.resume()
      const read = () =>
        opened.page.evaluate(() => (window as unknown as Record<string, { stats(): Stats }>)['__automata']!.stats())
      const drawsWith = (await read()).renderer
      if (drawsWith === 'webgpu' || drawsWith === 'webgl')
        io.say(`It draws with ${drawsWith === 'webgpu' ? 'WebGPU' : 'WebGL'}.`)
      if (isSoftware(opened.renderer))
        return fail([
          problem(
            'Not measured: this computer has no graphics chip, so the number would be wrong.',
            'Run it on a computer with a graphics chip.',
          ),
        ])
      const samples: Stats[] = []
      // The frame counter leaves out its first 2 seconds, while the page warms up.
      for (let waited = 0; waited < (options.seconds + 2) * 1000; waited += 250) {
        // oxlint-disable-next-line no-await-in-loop -- one reading every quarter second, in order
        await opened.page.waitForTimeout(250)
        // oxlint-disable-next-line no-await-in-loop
        samples.push(await read())
      }
      await opened.readCard()
      if (opened.errors().length) return fail(opened.errors())
      const last = samples.at(-1)
      const lowest = last?.lowest || last?.fps || 0
      const cost = costliest(samples)
      if (lowest < floor)
        return fail([
          problem(
            `It drops to ${lowest} frames a second, under ${floor}. The most time goes to ${cost}.`,
            'Draw less each frame, or do less in update, then check again.',
          ),
        ])
      io.say(`Smooth: at least ${lowest} frames a second on a slow phone. The most time goes to ${cost}.`)
      return ok({ lowest, renderer: opened.renderer, drawsWith })
    } finally {
      await opened.close()
    }
  },
}
