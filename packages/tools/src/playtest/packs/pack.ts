import { readFileSync, realpathSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { gunzipSync } from 'node:zlib'
import * as core from '@automataframework/core'
import { z } from 'zod'
import { runFairness } from '../fairness/fairness.ts'
import { actionsOf } from '../personas/actions.ts'
import type { Lab } from '../timeline.ts'

const count = z.int().nonnegative()
const run = z.tuple([count.positive(), count, z.array(z.number()).optional()])
const attempt = z.object({
  seed: z.int(),
  players: count.min(1).max(8),
  from: z.enum(['start', 'state']),
  state: z.base64().optional(),
  runs: z.array(run).optional(),
  end: z.object({ tick: count, hash: z.string(), outcome: z.enum(['win', 'lose']).nullable() }),
  signals: z.strictObject({
    restartMilliseconds: count.nullable(),
    quit: z.boolean(),
    confusionPauses: z.array(z.object({ tick: count, seconds: z.number().nonnegative() })),
  }),
})
const schema = z.object({
  format: z.literal(1),
  kind: z.literal('playtestPack'),
  game: z.string(),
  build: z.string(),
  size: z.object({ width: count, height: count, touch: z.boolean() }),
  actions: z.array(z.string()),
  attempts: z.array(attempt),
})
export type Pack = z.infer<typeof schema>

export function insideGame(cwd: string, path: string) {
  const file = realpathSync(resolve(cwd, path))
  if (!file.startsWith(realpathSync(cwd) + sep)) throw Error('Choose a pack inside the game.')
  return file
}

export function readPack(cwd: string, path: string) {
  return schema.parse(JSON.parse(readFileSync(insideGame(cwd, path), 'utf8')))
}

function decode(
  actions: string[],
  players: number,
  [ticks, mask, sticks = []]: z.infer<typeof run>,
): core.Play['runs'][number] {
  const inputs: core.Inputs = Array.from({ length: players }, () => ({ down: [], sticks: {} }))
  function apply(index: number, vector?: [number, number]) {
    const name = actions[index]
    if (!name) throw Error('Unknown pack action.')
    const prefix = /^(\d+):/.exec(name)
    const input = inputs[Number(prefix?.[1] ?? 0)]
    if (!input) throw Error('Unknown pack player.')
    const id = name.slice(prefix?.[0].length ?? 0)
    const direction = /^(.+):(-?[\d.]+),(-?[\d.]+)$/.exec(id)
    if (direction) input.sticks[direction[1]!] = [Number(direction[2]), Number(direction[3])]
    else if (vector) input.sticks[id] = vector
    else input.down.push(id)
  }
  for (let index = 0; mask; index++, mask = Math.floor(mask / 2)) if (mask % 2) apply(index)
  if (sticks.length % 3) throw Error('Incomplete stick coordinates.')
  for (let offset = 0; offset < sticks.length; offset += 3) {
    const index = sticks[offset]!
    const x = sticks[offset + 1]!
    const y = sticks[offset + 2]!
    // Buttons beyond the safe integer mask use the recorder's [index, 1, 0] escape.
    apply(index, index >= 53 && x === 1 && y === 0 ? undefined : [x, y])
  }
  return [ticks, inputs]
}

export function inspectPack(
  lab: Lab,
  cwd: string,
  path: string,
  attemptNumber: number | undefined,
  timing: { budget: number; now: () => number },
) {
  const { game, build, actions, attempts } = readPack(cwd, path)
  if (game !== lab.about.game) throw Error('This pack belongs to another game.')
  const selected = attemptNumber ?? attempts.length
  const entry = attempts[selected - 1]
  if (!entry?.runs) throw Error('Choose an attempt with recorded inputs.')
  const { seed, players, end } = entry
  const runs = entry.runs.map((part) => decode(actions, players, part))
  const play: core.Play = {
    format: 1,
    id: 'play-' + seed,
    game,
    build,
    seed,
    players,
    runs,
    end: { tick: end.tick, hash: end.hash },
  }
  let state = core.newState(lab.game, { seed, players }, lab.main)
  let initial: core.Round | undefined
  if (entry.from === 'state') {
    if (!entry.state) throw Error('This attempt has no saved state.')
    const bytes = gunzipSync(Buffer.from(entry.state, 'base64'), { maxOutputLength: 16 * 1024 * 1024 })
    const restored = core.restoreState(JSON.parse(bytes.toString()), lab.main)
    if (!restored.ok) throw Error('Cannot restore ' + restored.missing)
    state = restored.state
    initial = core.recordRound(state).finish(state)
  }
  if (state.tick + runs.reduce((sum, [ticks]) => sum + ticks, 0) !== end.tick)
    throw Error('The recorded inputs do not cover the attempt.')
  for (const [duration, inputs] of runs)
    for (let tick = 0; tick < duration && !state.outcome; tick++)
      state = core.step(lab.game, state, structuredClone(inputs))
  if (core.hashState(state) !== end.hash || state.tick !== end.tick)
    throw Error(`This pack was recorded on build ${build}, and this is build ${lab.about.build}`)
  const result = runFairness(lab, {
    ...timing,
    play,
    players,
    seeds: [seed],
    seconds: core.secondsFromTicks(end.tick - (initial?.first ?? 0)),
    actions: actionsOf(core.contentSet(lab.main)),
    ...(initial && { initial }),
  })
  if (initial) {
    result.evidence.clear()
    for (const finding of result.report.findings) Object.assign(finding.evidence, { pack: path, attempt: selected })
  }
  return result
}
