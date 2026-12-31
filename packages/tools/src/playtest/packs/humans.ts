import { execFile } from 'node:child_process'
import { lstatSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import type { Io } from '../../lib/command-types.ts'
import { fail, ok } from '../../lib/result.ts'
import { describeReadings } from '../probe.ts'
import { finishReport, type PlaytestReport } from '../report.ts'
import { insideGame, readPack } from './pack.ts'
import { signals } from './signals.ts'

const input = z.object({
  packs: z.string().min(1).default('playtests/packs').describe('Folder of .playtest.json files inside the game.'),
  output: z.string().min(1).default('playtests').describe('Report folder inside the game.'),
})

export const humanReport = {
  summary: 'Report retries, quits, pauses and learning across saved playtest packs.',
  input,
  async run(options: z.output<typeof input>, io: Io) {
    try {
      const folder = insideGame(io.cwd, options.packs)
      const packs = readdirSync(folder)
        .filter((name) => name.endsWith('.playtest.json'))
        .toSorted()
        .map((name) => readPack(io.cwd, join(folder, name)))
      const first = packs[0]
      const attempts = packs.flatMap((pack) => pack.attempts)
      if (!first || !attempts.length) throw Error('No recorded attempts in this folder.')
      if (packs.some((pack) => pack.game !== first.game)) throw Error('Choose packs from one game.')
      const { humans, findings, ticksPlayed, seconds } = signals(packs)
      const seeds = [...new Set(attempts.map((entry) => entry.seed))]
      const report: PlaytestReport = {
        format: 1,
        kind: 'playtestReport',
        game: first.game,
        build: [...new Set(packs.map((pack) => pack.build))].join(', '),
        run: { seeds, seconds, players: attempts[0]!.players },
        readings: describeReadings(),
        results: { humans },
        findings,
        coverage: { ticksPlayed, seedsFinished: seeds.length, stoppedEarly: false },
      }
      const rows = Object.entries(humans).map(([name, value]) => `- ${name} ${value ?? 'unavailable'}`)
      return finishReport(io, options.output, report, new Map(), ['', '## Human playtests', '', ...rows, ''].join('\n'))
    } catch (error) {
      return fail([{ file: options.packs, line: 1, message: String(error), fix: 'Check the packs and report folder.' }])
    }
  },
}

export const build = {
  summary: 'Build dist-playtest/ with the Save recorder available at ?playtest=1.',
  input: z.object({}),
  async run(_options: unknown, { cwd, env, say }: Io) {
    const folder = 'dist-playtest'
    try {
      if (lstatSync(join(cwd, folder), { throwIfNoEntry: false })?.isSymbolicLink())
        throw Error('Cannot build through a link.')
      const project = createRequire(join(cwd, 'package.json'))
      const vite = join(dirname(project.resolve('vite/package.json')), 'bin/vite.js')
      await promisify(execFile)('node', [vite, 'build', '--outDir', folder, '--logLevel', 'error'], {
        cwd,
        env: { ...process.env, ...env, AUTOMATA_PLAYTEST: '1' },
      })
      say('Built dist-playtest/. Open with ?playtest=1 to record.')
      return ok({ folder })
    } catch (error) {
      return fail([{ file: folder, line: 1, message: String(error), fix: 'Check the game and its Vite build.' }])
    }
  },
}
