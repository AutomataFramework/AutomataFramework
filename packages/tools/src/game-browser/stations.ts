import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { ticksFromSeconds, type Problem, type Result } from '@automataframework/core'
import { z } from 'zod'
import type { Io } from '../lib/command-types.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import { fail, ok } from '../lib/result.ts'
import { reach } from './enter.ts'
import { openGame, type GameWindow, type Replay, type SizeName } from './open.ts'
import { problem } from './problems.ts'

export const stateName = z.optional(z.string().regex(/^[a-z0-9][a-z0-9-]*$/))
const recording = /^(?:[a-z0-9][a-z0-9-]*|(?!\/|.*\.\.\/)[a-zA-Z0-9._/-]+\.json)$/
export const playSource = z.optional(z.string().regex(recording))
const name = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
const stationSchema = z.object({ station: name, tick: z.int().min(0).max(36_000), play: playSource, state: stateName })
export type Station = z.infer<typeof stationSchema>

async function automatic(cwd: string) {
  const paths = (await nodeFolder(cwd).list('plays')).map(({ path }) => path)
  const play = paths.toSorted().find((path) => /^plays\/[^/]+\.json$/.test(path))
  const times = { start: 1, early: 5, later: 15 }
  return Object.entries(times).map(([station, seconds]) => ({ station, tick: ticksFromSeconds(seconds), play }))
}

type Options = { route?: string | undefined; seed?: number | undefined; output?: string | undefined }
export async function captureStations(
  io: Io,
  text: string,
  sizes: SizeName[],
  { route, seed: initial = 1, output = 'shots/inspect' }: Options,
  read: (cwd: string, path: string) => unknown,
  prepare: (io: Io, station: Station, tick: number) => Promise<Result<Replay | undefined>>,
) {
  const files = nodeFolder(io.cwd)
  const save = (path: string, value: unknown) =>
    files.writeWhole(posix.join(output, path, 'inspect.json'), Buffer.from(JSON.stringify(value, null, 2) + '\n'))
  const frames = new Map<string, unknown>()
  const errors: Problem[] = []
  let stations: Station[]
  try {
    const data = text === 'auto' ? await automatic(io.cwd) : read(io.cwd, text)
    stations = stationSchema.array().nonempty().parse(data)
    if (new Set(stations.map(({ station }) => station)).size !== stations.length) throw Error()
  } catch {
    return fail([problem('Provide a list of unique stations and ticks from 0 to 36000 inside the game.')])
  }
  // oxlint-disable no-await-in-loop -- open one browser at a time
  for (const item of stations) {
    const prepared = await prepare(io, item, item.tick)
    if (!prepared.ok) return prepared
    const replay = prepared.value
    for (const size of sizes) {
      const opened = await openGame(io.cwd, io.env, io.say, { size, route, seed: replay?.seed ?? initial })
      try {
        const advance = (milliseconds: number) => opened.page.clock.fastForward(Math.min(96, milliseconds))
        errors.push(...(await reach({ ...opened, advance }, replay, item.tick)))
        const png = await opened.page.screenshot()
        const details = await opened.page.evaluate(() => {
          const game = (window as unknown as GameWindow)['__automata']
          const { tick, seed } = game.state()
          return { tick, seed, screen: game.screen?.() ?? '', hud: game.hud?.() ?? null }
        })
        if (details.tick !== item.tick) errors.push(problem(`Expected tick ${item.tick} at ${item.station}.`))
        await opened.readCard()
        errors.push(...opened.errors())
        const picture = createHash('sha256').update(png).digest('hex')
        const problems = opened.problems()
        const report = { station: item.station, size, ...details, renderer: opened.renderer, problems, picture }
        const key = item.station + '/' + size
        await files.writeWhole(posix.join(output, key, 'native.png'), png)
        await save(key, report)
        frames.set(key, report)
      } finally {
        await opened.close()
      }
    }
  }
  await save('', { frames: Object.fromEntries(frames) })
  return errors.length ? fail(errors) : ok([...frames.keys()])
}
