#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isCancel, select, text } from '@clack/prompts'
import pc from 'picocolors'
import { create } from './index.ts'

/** One answer to a question with set answers. A disabled one is shown but cannot be picked. */
export type Choice = { value: string; label: string; hint?: string; disabled?: boolean }

/** What the command reaches: where it runs, whether a person can answer, how it asks, and where its words go. */
export type Io = {
  cwd: string
  /** True when a person is at a terminal to answer a question; false in CI or a pipe. */
  terminal: boolean
  ask(question: string): Promise<string | undefined>
  /** Asks a question with set answers; undefined when the person says nothing. */
  choose(question: string, options: Choice[]): Promise<string | undefined>
  say(line: string): void
}

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

/**
 * The kinds of game the starter can make (Factory: each kind names the template it copies). 3D is shown from the
 * start, as coming soon, and turns on when the 3D package lands with its own template.
 */
const kinds: Choice[] = [
  { value: '2d', label: '2D', hint: 'flat, like a cartoon' },
  { value: '3d', label: '3D (coming soon)', disabled: true },
]
const templates: Record<string, string> = { '2d': '../template' }
const flags = new Set(kinds.map((kind) => `--${kind.value}`))

/** `npm create automata my-game`: makes the game, asking for its name and its kind when there is a person to ask. */
export async function main(args: string[], io: Io): Promise<number> {
  const unknown = args.find((argument) => argument.startsWith('-') && !flags.has(argument))
  if (unknown) {
    io.say(`I do not know ${unknown}. Try: npm create automata my-game`)
    return 1
  }
  let name = args.find((argument) => !argument.startsWith('-'))
  let kind = args.find((argument) => flags.has(argument))?.slice(2)
  if (!name && !io.terminal) {
    io.say('What is your game called? Put its name after the command: npm create automata my-game')
    return 1
  }
  name ||= (await io.ask('What is your game called?'))?.trim()
  if (!name) {
    io.say('No game made. Try again with a name, like: npm create automata my-game')
    return 1
  }
  // With no person to ask, as in CI or for an agent, the game is 2D.
  if (!kind) kind = io.terminal ? await io.choose('2D or 3D?', kinds) : '2d'
  if (!kind) {
    io.say('No game made. Try again and pick 2D.')
    return 1
  }
  const template = templates[kind]
  if (!template) {
    io.say(`3D is coming soon. For now, make a 2D game: npm create automata ${name}`)
    return 1
  }
  try {
    const { version } = JSON.parse(readFileSync(here('../package.json'), 'utf8')) as { version: string }
    create(resolve(io.cwd, name), here(template), version)
    io.say(`Made ${name}, a 2D game. To play it:\n  cd ${name}\n  npm install\n  npm run dev`)
    return 0
  } catch (error) {
    io.say((error as Error).message)
    return 1
  }
}

if (import.meta.main)
  process.exitCode = await main(process.argv.slice(2), {
    cwd: process.cwd(),
    terminal: Boolean(process.stdin.isTTY && process.stdout.isTTY),
    ask: async (question) => {
      const answer = await text({ message: question, placeholder: 'my-game' })
      return isCancel(answer) ? undefined : answer
    },
    choose: async (question, options) => {
      const answer = await select({ message: question, options })
      return isCancel(answer) ? undefined : answer
    },
    say: (line) => console.log(line.startsWith('Made ') ? pc.green(line) : line),
  })
