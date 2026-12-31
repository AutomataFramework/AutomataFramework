import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Outside } from '../../../../../src/asset-adapters/contract/outside.ts'
import { audioBrief, options, sample } from './audio.ts'

const midi = { path: 'intake/music/bell.mid', bytes: Buffer.from('MThd\x00\xff', 'latin1') }
const start: Outside['start'] = async (command, input, { cwd }) => {
  if (input || !readFileSync(join(cwd, command.at(-1)!)).equals(midi.bytes)) throw Error('Wrong MIDI input.')
  writeFileSync(join(cwd, command[command.indexOf('-F') + 1]!), sample)
  return { code: 0, output: '' }
}

export const soundfontFixture = {
  brief: audioBrief('music', 'A bell'),
  settings: { program: 'fluidsynth', soundFont: 'piano.sf2' },
  options: { ...options, inputs: [midi] },
  start,
  routes: () => ({}),
  charges: [],
  waits: [],
}
