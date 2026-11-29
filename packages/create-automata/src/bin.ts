#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isCancel, text } from '@clack/prompts'
import { Command, CommanderError } from 'commander'
import pc from 'picocolors'
import { create, gameId } from './index.ts'

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))
const colors = pc.createColors(Boolean(process.stdout.isTTY && pc.isColorSupported))

async function scaffold(name: string | undefined): Promise<void> {
  if (!name) {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      throw new Error('What is your game called? For example: npm create automata my-game')
    }
    const answer = await text({
      message: 'What is your game called?',
      placeholder: 'my-game',
      validate: (value) => (value && gameId(value) ? undefined : 'Give the game a name like my-game.'),
    })
    if (isCancel(answer)) return
    name = answer
  }
  const { version } = JSON.parse(readFileSync(here('../package.json'), 'utf8')) as { version: string }
  create(resolve(name), here('../template'), version)
  console.log(`${colors.green(`Made ${name}.`)} To play it:\n  cd ${name}\n  npm install\n  npm run dev`)
}

const program = new Command()
  .name('create-automata')
  .description('Make a game with Automata Framework.')
  .argument('[name]', 'the game folder')
  .exitOverride()
  .action(scaffold)

try {
  await program.parseAsync()
} catch (error) {
  process.exitCode = error instanceof CommanderError ? error.exitCode : 1
  if (!(error instanceof CommanderError)) console.log(colors.red((error as Error).message))
}
