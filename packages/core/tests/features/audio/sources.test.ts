import { expect, test } from 'bun:test'
import type { SoundFile } from '../../../src/audio-content/sound.ts'
import { soundPlanner } from '../../../src/audio-sources/plan.ts'

const buffer = (id: string) => ({ duration: id === 'gust' ? 1 : 4 }) as AudioBuffer

test('the shortest incoming stem limits both the next crossfade and the loop overlap', () => {
  const stems = [
    { id: 'long', sound: 'wind' },
    { id: 'short', sound: 'gust' },
  ]
  const sounds = [
    { id: 'one', sound: 'weather' },
    { id: 'two', sound: 'weather' },
  ]
  const base = { format: 1, kind: 'sound' } as const
  const definitions: SoundFile[] = [
    { ...base, id: 'weather', source: { type: 'synchronized', stems } },
    { ...base, id: 'storm', source: { type: 'playlist', order: 'sequence', loop: true, fadeSeconds: 2, sounds } },
  ]
  const plan = soundPlanner(new Map(definitions.map((sound) => [sound.id, sound])), buffer, new Map())
  expect(plan('storm', 0)).toMatchObject({
    overlap: 0.5,
    duration: 7.5,
    clips: [
      { fadeOut: 0.5 },
      { fadeOut: 0 },
      { at: 3.5, fadeIn: 0.5, fadeOut: 0.5 },
      { at: 3.5, fadeIn: 0.5, fadeOut: 0 },
    ],
  })
})
