#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isCancel, select, text } from '@clack/prompts'
import pc from 'picocolors'
import { create } from './index.ts'
import { workspace } from './lib/tarballs.ts'
import { roles, type Seats, teamFile, writeTeam } from './lib/team.ts'

/** One answer to a question with set answers. A disabled one is shown but cannot be picked. */
export type Choice = { value: string; label: string; hint?: string; disabled?: boolean }

/** What the command reaches: where it runs, whether a person can answer, how it asks, and where its words go. */
export type Io = {
  cwd: string
  env: Record<string, string | undefined>
  /** True when a person is at a terminal to answer a question; false in CI or a pipe. */
  terminal: boolean
  ask(question: string, placeholder?: string): Promise<string | undefined>
  /** Asks a question with set answers; undefined when the person says nothing. */
  choose(question: string, options: Choice[]): Promise<string | undefined>
  say(line: string): void
}

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

const kinds: Choice[] = [
  { value: '2d', label: '2D', hint: 'flat, like a cartoon' },
  { value: '3d', label: '3D', hint: 'with depth, like a diorama' },
]
const templates: Record<string, string> = { '2d': '../template', '3d': '../template-3d' }
const kindFlags = new Set(kinds.map((kind) => `--${kind.value}`))
const flags = new Set([...kindFlags, '--no-team'])

async function askTeam(io: Io): Promise<Seats | undefined> {
  const mode = await io.choose('Who builds this game?', [
    { value: 'solo', label: 'One agent', hint: 'no setup' },
    { value: 'team', label: 'A team of agents', hint: 'one agent for each role' },
  ])
  if (!mode) return
  const seats: Seats = {}
  if (mode === 'solo') return seats
  for (const role of roles) {
    // oxlint-disable-next-line no-await-in-loop -- only one question can own the terminal
    const answer = await io.ask(`Which agent is the ${role}? Leave it empty for the one you are talking to.`)
    if (answer === undefined) return
    seats[role] = answer
  }
  return seats
}

/** `npm create automata my-game`: makes the game, asking for its name and its kind when there is a person to ask. */
export async function main(args: string[], io: Io): Promise<number> {
  const option = args.indexOf('--tarballs')
  const directory = option < 0 ? undefined : args[option + 1]
  if (option >= 0) {
    if (!directory || directory.startsWith('-')) {
      io.say('Give --tarballs the folder made by bridge-pack.')
      return 1
    }
    args = args.toSpliced(option, 2)
  }
  const unknown = args.find((argument) => argument.startsWith('-') && !flags.has(argument))
  if (unknown) {
    io.say(`I do not know ${unknown}. Try: npm create automata my-game`)
    return 1
  }
  let name = args.find((argument) => !argument.startsWith('-'))
  let kind = args.find((argument) => kindFlags.has(argument))?.slice(2)
  if (!name && !io.terminal) {
    io.say('What is your game called? Put its name after the command: npm create automata my-game')
    return 1
  }
  name ||= (await io.ask('What is your game called?', 'my-game'))?.trim()
  if (!name) {
    io.say('No game made. Try again with a name, like: npm create automata my-game')
    return 1
  }
  // With no person to ask, as in CI or for an agent, the game is 2D.
  if (!kind) kind = io.terminal ? await io.choose('2D or 3D?', kinds) : '2d'
  const template = kind && templates[kind]
  if (!kind || !template) {
    io.say('No game made. Try again and pick 2D or 3D.')
    return 1
  }
  const file = io.terminal && !args.includes('--no-team') && teamFile(io.env)
  const seats = file && !existsSync(file) ? await askTeam(io) : undefined
  try {
    const { version } = JSON.parse(readFileSync(here('../package.json'), 'utf8')) as { version: string }
    const folder = resolve(io.cwd, name)
    const settings = directory && workspace(folder, resolve(io.cwd, directory), here(template))
    create(folder, here(template), version)
    if (settings) writeFileSync(join(folder, 'pnpm-workspace.yaml'), settings)
    const commands = settings ? 'pnpm install --offline\n  pnpm dev' : 'npm install\n  npm run dev'
    io.say(`Made ${name}, a ${kind.toUpperCase()} game. To play it:\n  cd ${name}\n  ${commands}`)
  } catch (error) {
    io.say((error as Error).message)
    return 1
  }
  if (file && seats) {
    try {
      if (writeTeam(file, seats))
        io.say('Saved who builds your games in team.json. In the game, npm run team shows it.')
    } catch {
      io.say('I could not save team.json. The game works with one agent.')
    }
  }
  return 0
}

if (import.meta.main)
  process.exitCode = await main(process.argv.slice(2), {
    cwd: process.cwd(),
    env: process.env,
    terminal: Boolean(process.stdin.isTTY && process.stdout.isTTY),
    ask: async (question, placeholder = '') => {
      const answer = await text({ message: question, placeholder })
      return isCancel(answer) ? undefined : answer
    },
    choose: async (question, options) => {
      const answer = await select({ message: question, options })
      return isCancel(answer) ? undefined : answer
    },
    say: (line) => console.log(line.startsWith('Made ') ? pc.green(line) : line),
  })
