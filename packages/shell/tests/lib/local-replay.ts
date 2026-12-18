import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Page } from '@playwright/test'
import { changeFile, expect } from './fixture.ts'
import { gameDir, setRoundSeconds } from './test-game.ts'

/** Replay the browser's exact inputs and end hash against the same game and level in plain Node. */
export async function replayLocal(page: Page) {
  const play = await page.evaluate(() => {
    const { start, runs } = (window as unknown as { localRecording: { start: object; runs: unknown[] } }).localRecording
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
  const cwd = mkdtempSync(resolve(gameDir, '../.local-'))
  try {
    cpSync(join(gameDir, 'src'), join(cwd, 'src'), { recursive: true })
    const content = join(cwd, 'public')
    cpSync(join(gameDir, 'public'), content, { recursive: true })
    setRoundSeconds(content)
    // The CLI loads non-episode content at startup. Include the two levels the browser loads on demand.
    changeFile(content, 'automata.json', (file) => ({
      ...file,
      content: (file.content as Record<string, unknown>[]).map((entry) => Object.assign(entry, { episode: undefined })),
    }))
    mkdirSync(join(cwd, 'plays'))
    writeFileSync(join(cwd, 'plays/local.json'), JSON.stringify(play))
    const replay = spawnSync(process.execPath, [resolve(gameDir, '../../../../tools/dist/bin.js'), 'replay'], {
      cwd,
      encoding: 'utf8',
    })
    expect(replay.stdout + replay.stderr).toContain('All 1 plays end the same')
    expect(replay.status).toBe(0)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
