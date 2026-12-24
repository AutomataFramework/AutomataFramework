// Spec A, section 4.3: no tick reads a setting of the manifest, so a tag never changes a play.
import { expect, test } from 'bun:test'
import {
  type Inputs,
  type Manifest,
  type ManifestOverride,
  applyOverrides,
  builtInTags,
  recordPlay,
  replayPlay,
} from '@automataframework/core'
import { openGame } from './lib/headless-games.ts'

/** Another value for every setting that a tag may replace. */
const others: Required<ManifestOverride> = {
  name: 'Another game',
  size: [160, 90],
  look3D: 'modern',
  grows: 'none',
  orientations: 'portrait',
  fullscreen: 'required',
  languages: ['ar'],
  start: 'play',
}
const right: Inputs = [{ down: [], sticks: { move: [0.6, 0.8] } }]
const jump: Inputs = [{ down: ['jump'], sticks: { move: [1, 0] } }]

test.each(['create-automata/template', 'create-automata/template-3d'])(
  'one play of %s ends in the same state under every tag',
  async (starter) => {
    async function open(tag?: string) {
      return openGame(starter, (path, text) => {
        if (path !== 'automata.json' || !tag) return text
        const manifest: Manifest = JSON.parse(text)
        return JSON.stringify(applyOverrides({ ...manifest, overrides: { [tag]: others } }, [tag]))
      })
    }
    const first = await open()
    using host = first.host
    const recording = recordPlay(first.game, { players: 1, seed: 20261222 }, undefined, host)
    for (let tick = 0; tick < 120; tick++) recording.push(tick === 40 ? jump : right)
    const play = recording.finish()
    for (const tag of builtInTags) {
      // oxlint-disable-next-line no-await-in-loop -- the games share the page's globals
      const tagged = await open(tag)
      using taggedHost = tagged.host
      expect(tagged.manifest, tag).toMatchObject(others)
      expect(replayPlay(tagged.game, play, taggedHost), tag).toMatchObject({ same: true, hash: play.end.hash })
    }
  },
  60_000,
)
