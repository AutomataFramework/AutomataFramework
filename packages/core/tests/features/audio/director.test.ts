import { expect, test } from 'bun:test'
import { createDirector, fadeSeconds } from '../../../src/features/audio/director.ts'

// The director decides what one bus of tracks does (music, or background sound). It knows no Web Audio and reads no
// clock of its own: each call is given the time, so these tests are the clock.
const lengths: Record<string, number> = { garden: 30, cave: 20, wind: 8 }
const director = () => createDirector((id) => lengths[id] ?? 0)
const level = (d: ReturnType<typeof director>, id: string, now: number): number | undefined =>
  d.levels(now).find((track) => track.id === id)?.level
const starts = (orders: ReturnType<ReturnType<typeof director>['play']>) => orders.filter((order) => 'start' in order)

test('a fade lasts a second and a half', () => {
  expect(fadeSeconds).toBe(1.5)
})

test('criterion 1: with nothing playing, the track starts and fades in over 1.5 s', () => {
  const d = director()
  const orders = d.play('garden', {}, 0)
  expect(orders).toEqual([
    { start: 'garden', offset: 0, at: 0 },
    { fade: 'garden', from: 0, to: 1, at: 0, until: 1.5 },
  ])
  expect([0, 0.75, 1.5, 4].map((now) => level(d, 'garden', now))).toEqual([0, 0.5, 1, 1])
})

test('criterion 1: a new track fades in while the old fades out, both heard part way, and the old one stops', () => {
  const d = director()
  d.play('garden', {}, 0)
  const orders = d.play('cave', {}, 10)
  expect(orders).toContainEqual({ fade: 'garden', from: 1, to: 0, at: 10, until: 11.5 })
  expect(orders).toContainEqual({ fade: 'cave', from: 0, to: 1, at: 10, until: 11.5 })
  expect([level(d, 'garden', 10), level(d, 'cave', 10)]).toEqual([1, 0])
  const garden = level(d, 'garden', 10.75) ?? 0
  const cave = level(d, 'cave', 10.75) ?? 0
  expect(garden > 0 && garden < 1 && cave > 0 && cave < 1).toBe(true)
  expect([level(d, 'garden', 11.5), level(d, 'cave', 11.5)]).toEqual([0, 1])
  expect(d.settle(11.4)).toEqual([])
  expect(d.settle(11.5)).toEqual([{ stop: 'garden' }])
  expect(d.levels(11.5)).toEqual([{ id: 'cave', level: 1 }])
})

test('criterion 1: a change mid-fade starts from the levels as they are, with no jump', () => {
  const d = director()
  d.play('garden', {}, 0)
  d.play('cave', {}, 10)
  const before = d.levels(10.75)
  const orders = d.play('wind', {}, 10.75)
  // The garden was already fading out: it keeps its own fade, which ends at 11.5. The cave turns round from 0.5.
  expect(orders.some((order) => 'fade' in order && order.fade === 'garden')).toBe(false)
  expect(orders).toContainEqual({ fade: 'cave', from: 0.5, to: 0, at: 10.75, until: 12.25 })
  expect(d.levels(10.75)).toEqual([...before, { id: 'wind', level: 0 }])
  expect(d.levels(11.5)).toEqual([
    { id: 'garden', level: 0 },
    { id: 'cave', level: 0.25 },
    { id: 'wind', level: 0.5 },
  ])
  expect(d.settle(11.5)).toEqual([{ stop: 'garden' }])
  expect(d.levels(12.25)).toEqual([
    { id: 'cave', level: 0 },
    { id: 'wind', level: 1 },
  ])
  expect(d.settle(12.25)).toEqual([{ stop: 'cave' }])
})

test('criterion 1: stop fades the track out over 1.5 s, then stops it', () => {
  const d = director()
  d.play('garden', {}, 0)
  expect(d.stop(5)).toEqual([{ fade: 'garden', from: 1, to: 0, at: 5, until: 6.5 }])
  expect(level(d, 'garden', 5.75)).toBe(0.5)
  expect(d.settle(6.5)).toEqual([{ stop: 'garden' }])
  expect(d.levels(7)).toEqual([])
  expect(d.stop(8)).toEqual([])
})

test('criterion 2: the track that plays, or that is fading in, asked again does nothing', () => {
  const d = director()
  expect(starts(d.play('garden', {}, 0))).toHaveLength(1)
  for (const now of [0, 0.5, 1, 3, 60]) expect(d.play('garden', {}, now)).toEqual([])
  expect(d.play('garden', { resume: true }, 61)).toEqual([])
  expect(d.levels(61)).toEqual([{ id: 'garden', level: 1 }])
})

test('criterion 2: a track fading out, asked again, fades back in from where its level is, with no new copy', () => {
  const d = director()
  d.play('garden', {}, 0)
  d.play('cave', {}, 10)
  const orders = d.play('garden', {}, 10.75)
  expect(starts(orders)).toEqual([])
  expect(orders).toContainEqual({ fade: 'garden', from: 0.5, to: 1, at: 10.75, until: 12.25 })
  expect(orders).toContainEqual({ fade: 'cave', from: 0.5, to: 0, at: 10.75, until: 12.25 })
  expect(d.settle(12.25)).toEqual([{ stop: 'cave' }])
  expect(d.levels(12.25)).toEqual([{ id: 'garden', level: 1 }])
})

test('criterion 3: a track can resume where it was, wrapped to its length; without resume it starts again', () => {
  const d = director()
  d.play('garden', {}, 0)
  d.play('cave', {}, 10)
  d.settle(20)
  const back = starts(d.play('garden', { resume: true }, 20))
  expect(back).toHaveLength(1)
  expect(Math.abs((back[0] as { offset: number }).offset - 10)).toBeLessThanOrEqual(0.05)

  // The cave started at 10 and was left at 20 (10 s in), then resumed at 65 and left at 66.5: 11.5 s in.
  d.play('cave', { resume: true }, 65)
  const cave = starts(d.play('wind', {}, 66.5))
  expect(cave.map((order) => (order as { start: string }).start)).toEqual(['wind'])
  d.settle(100)
  const again = starts(d.play('cave', { resume: true }, 100))
  expect(again).toHaveLength(1)
  expect(Math.abs((again[0] as { offset: number }).offset - 11.5)).toBeLessThanOrEqual(0.05)

  d.play('garden', {}, 200)
  d.settle(300)
  expect(starts(d.play('cave', {}, 300))).toEqual([{ start: 'cave', offset: 0, at: 300 }])
})

test('criterion 3: a place past the length wraps round, and a track never played resumes from 0', () => {
  const d = director()
  d.play('wind', {}, 0)
  d.stop(19)
  d.settle(30)
  const wind = starts(d.play('wind', { resume: true }, 30))
  // 19 s of an 8 s loop: 3 s into its third time round.
  expect(Math.abs((wind[0] as { offset: number }).offset - 3)).toBeLessThanOrEqual(0.05)
  expect(starts(d.play('garden', { resume: true }, 31))).toEqual([{ start: 'garden', offset: 0, at: 31 }])
})

test('criterion 4: two directors, one a bus each, never touch each other', () => {
  const music = director()
  const background = director()
  music.play('garden', {}, 0)
  background.play('wind', {}, 0)
  expect(music.play('cave', {}, 5).some((order) => 'fade' in order && order.fade === 'wind')).toBe(false)
  expect(background.levels(5.75)).toEqual([{ id: 'wind', level: 1 }])
  expect(music.stop(10).map((order) => ('fade' in order ? order.fade : ''))).not.toContain('wind')
  expect(background.levels(12)).toEqual([{ id: 'wind', level: 1 }])
})
