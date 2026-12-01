#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isCancel, text } from '@clack/prompts'
import pc from 'picocolors'
import { create } from './index.ts'

/** What the command reaches: where it runs, whether a person can answer, how it asks, and where its words go. */
export type Io = {
  cwd: string
  /** True when a person is at a terminal to answer a question; false in CI or a pipe. */
  terminal: boolean
  ask(question: string): Promise<string | undefined>
  say(line: string): void
}

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

/** `npm create automata my-game`: makes the game, asking for its name when there is a person to ask. */
export async function main(args: string[], io: Io): Promise<number> {
  let name = args[0]
  if (!name && !io.terminal) {
    io.say('What is your game called? Put its name after the command: npm create automata my-game')
    return 1
  }
  name ||= (await io.ask('What is your game called?'))?.trim()
  if (!name) {
    io.say('No game made. Try again with a name, like: npm create automata my-game')
    return 1
  }
  try {
    const { version } = JSON.parse(readFileSync(here('../package.json'), 'utf8')) as { version: string }
    create(resolve(io.cwd, name), here('../template'), version)
    io.say(`Made ${name}. To play it:\n  cd ${name}\n  npm install\n  npm run dev`)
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
    say: (line) => console.log(line.startsWith('Made ') ? pc.green(line) : line),
  })
