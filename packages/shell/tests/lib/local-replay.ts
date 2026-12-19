import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { type Play, type Start, createContext, loadGame, provide, release, replayPlay } from '@automataframework/core'
import type { Page } from '@playwright/test'
import { game } from '../fixtures/test-game/src/game.ts'
import { changeFile, expect } from './fixture.ts'
import { gameDir, setRoundSeconds } from './test-game.ts'

/** Replay the browser's exact inputs and end hash against the same game and level in plain Node. */
export async function replayLocal(page: Page) {
  const play = await page.evaluate((): Play => {
    const { start, runs } = (window as unknown as { localRecording: { start: Start; runs: Play['runs'] } })
      .localRecording
    const api = window['__automata']
    return {
      format: 1,
      id: 'local',
      game: 'test-game',
      build: '',
      ...start,
      runs,
      end: { tick: api.state().tick, hash: api.hash() },
    }
  })
  await replayRecording(play)
}
export async function replayRecording(play: Play) {
  const cwd = mkdtempSync(resolve(gameDir, '../.local-'))
  const own = createContext()
  try {
    const content = join(cwd, 'public')
    cpSync(join(gameDir, 'public'), content, { recursive: true })
    setRoundSeconds(content)
    // Include the two levels the browser loads on demand.
    changeFile(content, 'automata.json', (file) => ({
      ...file,
      content: (file.content as Record<string, unknown>[]).map((entry) => Object.assign(entry, { episode: undefined })),
    }))
    // CI runs browser tests from source without dist/, so replay in Playwright's Node process.
    const loaded = await loadGame((path) => readFile(join(content, path), 'utf8'), own)
    expect(loaded.ok).toBe(true)
    const again = provide(own, () => replayPlay(game, play))
    expect(again.state.tick).toBe(play.end.tick)
    expect(again.hash).toBe(play.end.hash)
    expect(again.same).toBe(true)
  } finally {
    release(own)
    rmSync(cwd, { recursive: true, force: true })
  }
}
