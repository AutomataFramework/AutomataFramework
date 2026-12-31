import { fork } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { extname } from 'node:path'
import { checkPath } from '@automataframework/core'
import { chromium } from 'playwright-core'
import { z } from 'zod'
import { problem } from '../../game-browser/problems.ts'
import type { Io } from '../../lib/command-types.ts'
import { nodeFolder } from '../../lib/node-folder.ts'
import { fail, ok } from '../../lib/result.ts'
import type { Start } from '../coldplay/host.ts'
import { coldStep, reflection, type ColdStep } from '../coldplay/report.ts'
import type { Action } from '../coldplay/session.ts'

const input = z.object({
  session: z.uuid().optional().describe('Continue the session in the last frame.'),
  size: z.enum(['phone', 'computer']).default('phone').describe('Phone or computer. Defaults to phone.'),
  seed: z.coerce.number().int().positive().max(0x7fffffff).default(1).describe('Fixed seed for the game.'),
  output: z.string().min(1).default('playtests').describe('Folder inside the game for this session.'),
  key: z.string().min(1).optional().describe('Key to hold, such as ArrowRight.'),
  milliseconds: z.coerce
    .number()
    .int()
    .positive()
    .max(90_000)
    .optional()
    .describe('How long to hold the key. Stops at a prompt.'),
  tap: z
    .string()
    .regex(/^\d+,\d+$/)
    .optional()
    .describe('Tap x,y in the frame.'),
  reflection: z
    .union([z.string(), reflection])
    .optional()
    .describe(
      'JSON with goal, fault (' +
        reflection.shape.fault.options.join(' | ') +
        '), feeling (' +
        reflection.shape.feeling.options.join(' | ') +
        ') and next.',
    ),
  end: z.boolean().optional().describe('Finish and save the report.'),
})

function start(io: Io, options: Start) {
  const host = new URL('../coldplay/host' + extname(import.meta.filename), import.meta.url)
  return new Promise<ColdStep>((resolve, reject) => {
    const child = fork(host, [JSON.stringify(options)], {
      cwd: io.cwd,
      detached: true,
      stdio: 'ignore',
      execArgv: [],
      env: { ...process.env, ...io.env },
      execPath: process.versions['bun'] ? 'node' : process.execPath,
    })
    child.once('error', reject)
    child.once('exit', reject)
    child.once('message', (step: ColdStep) => {
      child.unref()
      resolve(step)
    })
  })
}

const connection = z.object({
  endpoint: z.string().regex(/^ws:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+$/),
  port: z.number().int().positive().max(65535),
})

// Connections have isolated contexts. Route the request through this connection to the owner of the paused page.
async function advance(io: Io, folder: string, action: Action): Promise<ColdStep | string> {
  const bytes = await nodeFolder(io.cwd).read(folder + '/session.json')
  const { endpoint, port } = connection.parse(JSON.parse(new TextDecoder().decode(bytes)))
  const browser = await chromium.connect(endpoint, { timeout: 5000 })
  try {
    const context = await browser.newContext()
    const url = 'http://127.0.0.1:' + port + new URL(endpoint).pathname
    const response = await context.request.post(url, { data: action, timeout: 180_000, maxRedirects: 0 })
    return await response.json()
  } finally {
    await browser.close()
  }
}

const refuse = (message: string) => fail([problem(message)])
export const coldplay = {
  input,
  async run(options: z.output<typeof input>, io: Io) {
    const { size, seed, output, key, milliseconds, tap, end, reflection: answer } = options
    const session = options.session ?? randomUUID()
    const folder = output + '/coldplay/' + session
    try {
      checkPath(folder)
    } catch {
      return refuse('Choose an --output folder inside the game.')
    }
    const action: Action = {}
    if (answer !== undefined) {
      try {
        action.reflection = reflection.parse(typeof answer === 'string' ? JSON.parse(answer) : answer)
      } catch {
        return refuse('Give --reflection a goal, fault, feeling and next as JSON.')
      }
    }
    if (key && milliseconds && !tap && !end) action.move = { key, milliseconds }
    else if (tap && !key && !milliseconds && !end) action.move = { tap, milliseconds: 250 }
    else if (key || milliseconds || tap) return refuse('Choose --key with --milliseconds, or --tap, or --end.')
    if (end) action.end = true
    if (!options.session && Object.keys(action).length) return refuse('Start a session first, then use --session.')
    if (options.session && !Object.keys(action).length) return refuse('Choose a key, tap, reflection or --end.')
    try {
      const step = options.session
        ? await advance(io, folder, action)
        : await start(io, { session, folder, size, seed })
      if (typeof step === 'string') return refuse(step)
      io.say(JSON.stringify(coldStep.parse(step)))
      return ok(undefined)
    } catch {
      return refuse(
        options.session
          ? 'Session unavailable. Check the input or start a new session.'
          : 'Could not open the game. Check the build, browser and output folder.',
      )
    }
  },
}
