#!/usr/bin/env node
import { randomInt } from 'node:crypto'
import { Command, CommanderError } from 'commander'
import { cleanMarkedFile } from './features/make/repair.ts'
import { clean } from './features/clean/clean.ts'
import { makeArt, reviewArt } from './features/make/make.ts'

const HELP = `Make a picture:      make-art <brief.json> --ledger <spend-list.json>
Clean a marked PNG:  make-art clean <picture.png> (in place, offline)
Reimagine a picture: make-art review <picture.png> --ledger <spend-list.json>

The brief is a JSON file: { "name": "hero", "prompt": "a small knight, pixel art" }.
The spend list keeps every call's cost; a month stops at $50.
The fal.ai key goes in FAL_KEY.`

type Asked = { picture?: string | undefined; brief?: string | undefined; ledger?: string | undefined }

/** Reads the words with commander: `make-art <brief>` or `make-art review <picture>`, each with `--ledger <file>`. */
async function read(args: string[], say: (line: string) => void): Promise<Asked | number> {
  let asked: Asked | undefined
  const program = new Command('make-art')
    .exitOverride()
    .configureOutput({ writeOut: (text) => say(text.trimEnd()), writeErr: () => {} })
    .configureHelp({ formatHelp: () => HELP })
    .argument('[brief]')
    .option('--ledger <file>')
    .action((brief: string | undefined, flags: { ledger?: string }) => void (asked = { brief, ledger: flags.ledger }))
  program
    .command('review')
    .argument('[picture]')
    .option('--ledger <file>')
    .configureHelp({ formatHelp: () => HELP })
    .action(
      (picture: string | undefined, flags: { ledger?: string }) => void (asked = { picture, ledger: flags.ledger }),
    )
  try {
    await program.parseAsync(args, { from: 'user' })
  } catch (error) {
    if (error instanceof CommanderError && error.exitCode === 0) return 0
    if (!(error instanceof CommanderError)) throw error
  }
  return asked ?? 1
}

/** Runs the command and gives back its exit code. */
export async function main(args: string[], env: NodeJS.ProcessEnv, say: (line: string) => void): Promise<number> {
  if (args[0] === 'clean' && args.length === 2 && args[1]?.toLowerCase().endsWith('.png')) {
    try {
      await cleanMarkedFile(args[1])
      say('Cleaned ' + args[1])
      return 0
    } catch (error) {
      say(error instanceof Error && !('code' in error) ? error.message : 'Check the PNG and its .art.json file.')
      return 1
    }
  }
  const asked = await read(args, say)
  if (asked === 0) return 0
  const target = typeof asked === 'number' ? undefined : (asked.picture ?? asked.brief)
  const ledger = typeof asked === 'number' ? undefined : asked.ledger
  if (typeof asked === 'number' || !target || !ledger) {
    say(HELP)
    return 1
  }
  const key = env['FAL_KEY']
  if (!key) {
    say('There is no fal.ai key. Put it in FAL_KEY and try again.')
    return 1
  }
  const deps = { fetch, key, ledger, now: () => new Date(), seed: () => randomInt(2 ** 31), clean }
  try {
    const path = asked.picture === undefined ? await makeArt(target, deps) : await reviewArt(target, deps)
    say(`Made ${path}`)
    return 0
  } catch (error) {
    say(error instanceof Error ? error.message : String(error))
    return 1
  }
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2), process.env, (line) => console.log(line))
