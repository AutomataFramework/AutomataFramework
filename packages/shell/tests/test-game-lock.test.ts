// The test game is built from one shared folder, and its words are compiled into that folder's node_modules. Two
// browser test workers that build it at once read each other's half-written files (main, 2026-12-08: "Unexpected end of
// JSON input" from the words plugin). These check that the builds take turns.
import { describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildTestGame, gameDir, lockPath, oneAtATime } from './lib/test-game.ts'

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

describe('the test game is built by one worker at a time', () => {
  test('two jobs on the same lock never overlap, and both finish', async () => {
    const lock = join(mkdtempSync(join(tmpdir(), 'lock-')), 'lock')
    const seen: string[] = []
    const job = (name: string) => async (): Promise<string> => {
      seen.push(`${name} in`)
      await wait(80)
      seen.push(`${name} out`)
      return name
    }
    const done = await Promise.all([oneAtATime(lock, job('a')), oneAtATime(lock, job('b'))])
    expect(done).toEqual(['a', 'b'])
    expect(seen).toEqual(['a in', 'a out', 'b in', 'b out'])
    expect(existsSync(lock)).toBe(false)
  })

  test('the lock is let go when the job fails', async () => {
    const lock = join(mkdtempSync(join(tmpdir(), 'lock-')), 'lock')
    const failing = oneAtATime(lock, () => Promise.reject(new Error('broke')))
    await expect(failing).rejects.toThrow('broke')
    expect(existsSync(lock)).toBe(false)
  })

  test('a lock left by a worker that died long ago does not hold the next one up', async () => {
    const lock = join(mkdtempSync(join(tmpdir(), 'lock-')), 'lock')
    mkdirSync(lock)
    const old = new Date(Date.now() - 10 * 60_000)
    utimesSync(lock, old, old)
    const started = Date.now()
    expect(await oneAtATime(lock, () => Promise.resolve('ran'))).toBe('ran')
    expect(Date.now() - started).toBeLessThan(2000)
  })

  test('buildTestGame waits while another worker holds the lock, then builds', async () => {
    const settings = join(gameDir, 'node_modules', '.automata', 'project.inlang', 'settings.json')
    mkdirSync(join(gameDir, 'node_modules'), { recursive: true })
    mkdirSync(lockPath)
    const before = existsSync(settings) ? statSync(settings).mtimeMs : 0
    let finished = false
    const building = buildTestGame().then((dir) => {
      finished = true
      return dir
    })
    try {
      await wait(1500)
      expect(finished).toBe(false)
      expect(existsSync(settings) ? statSync(settings).mtimeMs : 0).toBe(before)
    } finally {
      rmSync(lockPath, { recursive: true, force: true })
    }
    const built = await building
    expect(existsSync(join(built, 'index.html'))).toBe(true)
    expect(existsSync(lockPath)).toBe(false)
  }, 120_000)
})
