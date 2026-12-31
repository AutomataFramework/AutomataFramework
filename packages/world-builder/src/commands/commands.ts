import { clipImport } from '../clip-import/command.ts'
import { placementCommands } from '../asset-place/place.ts'
import { assetBrief } from '../asset-place/brief.ts'
import { failure } from './failure.ts'
import { assetReport } from '../asset-intake/reports.ts'
import { input, prepare } from '../asset-intake/prepare.ts'
import { splatsScatter } from './splats.ts'
import { anatomyAudit, anatomyList } from '../anatomy/audit.ts'
import { buildEnvironment, withSectorPlans } from '../environment/build.ts'
import { measureCommand } from '../inspection/measure.ts'
import { environmentLight } from './light.ts'
import { environmentCheck } from './environment.ts'
import { join } from 'node:path'
import type { Result } from '@automataframework/core'
import { z } from 'zod'
import { inspect, type Page } from '../inspection/capture.ts'
import { inspectCompare } from '../inspection/compare.ts'

type Io = { cwd: string; say(line: string): void; browser?(): Promise<Page> } & {
  command?(name: string): ((input: Record<string, unknown>) => Promise<Result<unknown>>) | undefined
}
const folder = z.string().regex(/^[\w-]+(?:\/[\w-]+)*\/?$/)
const captureInput = z.object({
  id: z.string().min(1).optional().describe('The plan or figure to inspect.'),
  route: z
    .string()
    .regex(/^\/(?:[\w-]+\/)*$/)
    .default('/')
    .describe('The built game route, such as /figure/.'),
  output: folder.default('shots/inspect').describe('Where to save pictures and reports in the game folder.'),
})
const compareInput = z.object({
  a: folder.describe('The earlier inspection folder.'),
  b: folder.describe('The later inspection folder.'),
})

/** Lists world building commands and their tool bindings. */
export const commands = [
  {
    name: 'inspect',
    tool: 'inspect_frames',
    summary: 'Save native pictures and measure flicker at each camera station.',
    input: captureInput,
    async run({ id, route, output }: z.infer<typeof captureInput>, io: Io): Promise<Result<string[]>> {
      if (!io.browser)
        return failure(new Error('Run npx playwright-core install chromium in the game folder to install a browser.'))
      const page = await io.browser()
      try {
        let frames = await inspect(page, io.cwd, route, output, id)
        if (!frames) {
          const shot = io.command?.('shot')
          if (!shot) throw Error('Provide inspection stations and looks with simple names in the built game.')
          const result = await shot({ stations: 'auto', sizes: 'computer,phone', route, output })
          if (!result.ok) return result
          frames = z.array(z.string()).parse(result.value)
          io.say('No inspect hook found. Captured stations with shot instead.')
        } else io.say('Saved ' + frames.join(', ') + ' in ' + output + '.')
        return { ok: true, value: frames }
      } catch (error) {
        return failure(error)
      }
    },
  },
  {
    name: 'inspect compare',
    tool: 'inspect_compare',
    summary: 'Name the differences between two inspection folders.',
    input: compareInput,
    async run({ a, b }: z.infer<typeof compareInput>, io: Io): Promise<Result<string[]>> {
      try {
        const changes = inspectCompare(join(io.cwd, a), join(io.cwd, b))
        io.say(changes.join('\n') || 'No changes.')
        return { ok: true, value: changes }
      } catch (error) {
        return failure(error)
      }
    },
  },
  clipImport,
  environmentCheck,
  anatomyList,
  anatomyAudit(withSectorPlans),
  {
    name: 'environment build',
    tool: 'environment_build',
    summary: 'Build sector geometry, colliders and light.',
    input: z.object({ id: z.string().optional().describe('The sector plan to build.') }),
    async run({ id }: { id?: string | undefined }, io: Io) {
      const result = buildEnvironment(io.cwd, id)
      if (result.ok) io.say(result.value.length ? 'Built ' + result.value.join(', ') + '.' : 'Already built.')
      return result
    },
  },
  environmentLight,
  measureCommand,
  splatsScatter,
  ...placementCommands,
  assetBrief,
  assetReport('inspect'),
  assetReport('budget'),
  {
    name: 'asset prepare',
    tool: 'asset_prepare',
    summary: 'Prepare a model, picture or sound and record its clearance.',
    input,
    async run(options: z.infer<typeof input>, io: Io): Promise<Result<string[]>> {
      try {
        const path = await prepare(io.cwd, options, io.browser, io.say)
        io.say('Prepared ' + path + '.')
        return { ok: true, value: [path] }
      } catch (error) {
        return failure(
          error instanceof Error && error.constructor === Error && !('code' in error)
            ? error
            : Error('Use a readable intake GLB, PNG, JPEG, WebP, WAV, MP3 or Ogg file.'),
        )
      }
    },
  },
]
