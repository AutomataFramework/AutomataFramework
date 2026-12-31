import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { teamFile as creatorFile, writeTeam } from '../../../../create-automata/src/lib/team.ts'
import { teamFile, teamSchema } from '../../../src/team/settings.ts'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'team-contract-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

test('T15: the team reader accepts every setup choice', () => {
  const choices = {
    solo: {},
    partial: { critic: 'reader', reviewer: 'judge' },
    full: { designer: 'writer', critic: 'reader', builder: 'maker', reviewer: 'judge' },
    empty: { designer: '', critic: '', builder: '', reviewer: '' },
  }
  for (const [name, seats] of Object.entries(choices)) {
    const file = join(root, name, 'team.json')
    writeTeam(file, seats)
    const settings = JSON.parse(readFileSync(file, 'utf8'))
    expect(teamSchema.parse(settings)).toEqual(settings)
    expect(settings.mode).toBe(name === 'solo' || name === 'empty' ? 'solo' : 'team')
  }
})

test('T15: the creator and reader agree on the personal settings path', () => {
  const home = join(root, 'home')
  for (const env of [
    { XDG_CONFIG_HOME: root, HOME: home },
    { HOME: home, USERPROFILE: root },
    { USERPROFILE: root },
    {},
    { XDG_CONFIG_HOME: '.', HOME: home },
    { HOME: 'relative' },
  ]) {
    expect(creatorFile(env)).toBe(teamFile(env))
  }
})

test('a concurrent save cannot replace the first team', () => {
  const file = join(root, 'team.json')
  writeTeam(file, { designer: 'writer' })
  const original = readFileSync(file)
  writeTeam(file, {})
  expect(readFileSync(file)).toEqual(original)
})
