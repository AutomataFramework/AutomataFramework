// Spec A, section 4.5: load, save, load again and replay. The bytes, the content hash and the play agree.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Inputs,
  type Manifest,
  type Play,
  canonicalFiles,
  contentSet,
  recordPlay,
  replayPlay,
} from '@automataframework/core'
import { contentKinds } from './lib/content-kinds.ts'
import { games, openGame } from './lib/headless-games.ts'

/** The same data with each record's fields in the opposite order. */
function turned(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(turned)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .toReversed()
      .map(([key, item]) => [key, turned(item)]),
  )
}

const right: Inputs = [{ down: [], sticks: { move: [0.6, 0.8], look: [0.3, 0] } }]
const jump: Inputs = [{ down: ['jump'], sticks: { move: [1, 0] } }]

test.each(games)(
  '%s keeps its bytes, its content hash and its play when its files are saved',
  async (name) => {
    /** Loads the game with these texts in place of its own files, and plays it or repeats a play. */
    async function open(texts: Readonly<Record<string, string>>, play?: Play) {
      const { game, manifest, folder, ...opened } = await openGame(name, (path, text) => texts[path] ?? text)
      using host = opened.host
      const { hash } = contentSet(host)
      if (play) return { hash, play, replayed: replayPlay(game, play, host), manifest, folder }
      const recording = recordPlay(game, { players: 1, seed: 20261222 }, undefined, host)
      for (let tick = 0; tick < 90; tick++) recording.push(tick === 30 ? jump : right)
      return { hash, play: recording.finish(), manifest, folder }
    }
    const first = await open({})
    const listed = ['automata.json', ...(first.manifest as Manifest).content.map(({ path }) => path)]
    const written = Object.fromEntries(
      listed.flatMap((path) => {
        if (path.startsWith('built/')) return []
        const base = join(import.meta.dir, '../packages/base-figures')
        const read = (folder: string) => JSON.parse(readFileSync(join(folder, path), 'utf8'))
        let data: unknown
        try {
          data = read(first.folder)
        } catch {
          data = read(base)
        }
        return [[path, JSON.stringify(turned(data))]]
      }),
    )
    const saved = canonicalFiles(written, contentKinds)
    expect(Object.keys(saved).toSorted()).toEqual(Object.keys(written).toSorted())
    for (const texts of [written, saved]) {
      // oxlint-disable-next-line no-await-in-loop -- the games share the page's globals
      const again = await open(texts, first.play)
      expect(again.hash).toBe(first.hash)
      expect(again.replayed).toMatchObject({ same: true, hash: first.play.end.hash })
      expect({ ...texts, ...canonicalFiles(texts, contentKinds) }).toEqual(saved)
    }
  },
  30_000,
)
