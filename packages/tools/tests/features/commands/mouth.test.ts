import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { markers, voiceWav } from '../../../../characters/tests/voice.ts'
import { cli, mcp, templateGame } from '../../lib/tools.ts'

test('sound mouth and sound_mouth write only the recorded sound markers and leave bad inputs alone', async () => {
  const cwd = templateGame()
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../characters'), join(modules, 'characters'), 'junction')
    const root = join(cwd, 'public')
    const manifest = join(root, 'automata.json')
    const game = JSON.parse(readFileSync(manifest, 'utf8'))
    game.content.push({ kind: 'sound', id: 'line', path: 'line.json' })
    game.assets.push({ kind: 'sound', id: 'voice', path: 'voice.wav' })
    writeFileSync(manifest, JSON.stringify(game))
    const path = join(root, 'line.json')
    const sound = { kind: 'sound', format: 1, id: 'line', file: 'voice', gain: 0.75 }
    writeFileSync(path, JSON.stringify({ ...sound, mouth: [{ tick: 3, shape: 'teeth' }] }))
    const wav = join(root, 'voice.wav')
    writeFileSync(wav, voiceWav())
    const command = ['sound', 'mouth', 'line']
    const result = await cli(cwd, command)
    expect(result.code, result.said).toBe(0)
    const saved = readFileSync(path, 'utf8')
    expect(JSON.parse(saved)).toEqual({ ...sound, mouth: markers })
    expect((await mcp(cwd, 'sound_mouth', { id: 'line' })).error).toBe(false)
    expect(readFileSync(path, 'utf8')).toBe(saved)
    writeFileSync(wav, 'truncated')
    expect((await cli(cwd, command)).code).toBe(1)
    expect(readFileSync(path, 'utf8')).toBe(saved)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
