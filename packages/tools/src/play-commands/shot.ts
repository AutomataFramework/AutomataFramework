import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import { savePipelines } from './pipelines.ts'
import { openGame, sizes } from '../game-browser/open.ts'
import { fail, ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'

type Game = {
  __automata?: {
    state(): { tick: number }
    pipelines?(): unknown
    started?: boolean
    screen?(): string
    send?(event: string): void
  }
}

// The shell draws its first frame before it asks the startup questions. Only play advances ticks.
function startForShot() {
  const game = (window as unknown as Game)['__automata']
  if (game?.started === undefined) return true
  if (!game.started) {
    const button = document.querySelector<HTMLButtonElement>(
      '.automata-press-to-start, .automata-shell .modal button.primary',
    )
    if (button) button.click()
    else if (game.screen?.() === 'pick-language') game.send?.('language-picked')
    return false
  }
  if (game.screen?.() !== 'menu') return game.state().tick > 0
  game.send?.('new-game')
  return true
}

export const notBuilt = fail([
  { file: 'dist', line: 1, message: 'The game is not built yet.', fix: 'Run npm run build, then try again.' },
])

export const shot = {
  summary: 'Open the built game in a browser and save a picture of it.',
  input: z.object({
    pipelines: z
      .boolean()
      .optional()
      .describe('Save the pipelines built by this shot in public/config/pipelines.json.'),
    tick: z.coerce
      .number()
      .int()
      .min(0)
      .max(36_000)
      .default(0)
      .describe('Take the picture once the game reaches this tick.'),
    size: z
      .enum(['phone', 'tablet', 'computer', 'phone-390', 'computer-1920'])
      .default('phone')
      .describe('The screen to look at it on.'),
    file: z
      .string()
      .regex(/\.png$/, 'end the name with .png')
      .optional()
      .describe('Where to save it in the game folder. shots/<size>-<tick>.png when left out.'),
  }),
  async run(
    input: { tick: number; size: keyof typeof sizes; file?: string | undefined; pipelines?: boolean | undefined },
    io: Io,
  ) {
    if (!existsSync(join(io.cwd, 'dist', 'index.html'))) return notBuilt
    const opened = await openGame(io.cwd, io.env, io.say, { size: input.size })
    try {
      if (input.tick > 0) await opened.page.waitForFunction(startForShot)
      await opened.page.waitForFunction(
        (tick) => ((window as unknown as Game)['__automata']?.state().tick ?? 0) >= tick,
        input.tick,
        { timeout: 60_000 + input.tick * 50 },
      )
      const file = input.file ?? `shots/${input.size}-${input.tick}.png`
      mkdirSync(dirname(join(io.cwd, file)), { recursive: true })
      await opened.page.screenshot({ path: join(io.cwd, file) })
      io.say(`Saved a picture of the game on a ${input.size} as ${file}.`)
      if (!input.pipelines) return ok({ file })
      const entries = await opened.page.evaluate(() => (window as unknown as Game)['__automata']?.pipelines?.())
      const saved = savePipelines(io.cwd, entries)
      if (!saved.ok) return saved
      io.say(`Saved the pipelines in public/${saved.value}.`)
      return ok({ file, pipelines: saved.value })
    } finally {
      await opened.close()
    }
  },
}
