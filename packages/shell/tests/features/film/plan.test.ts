// Criterion 11a: what a saved video and picture are called, and how sharp the video is.
import { expect, test } from 'bun:test'
import { ticksFromSeconds } from '@automataframework/core'
import { audioFrames, bitrateFor, fileName } from '../../../src/features/film/plan.ts'

test('the bit rate is 0.15 bits a pixel a frame at 60 frames a second: 8.3 Mbit/s at 1280 by 720', () => {
  expect(bitrateFor(1280, 720)).toBe(8_294_400)
  expect(bitrateFor(640, 360)).toBe(2_073_600)
})

test('a file is named after the game and the time; a picture adds the moment, as the bar reads it', () => {
  const at = new Date(2026, 11, 9, 16, 5)
  expect(fileName('record-and-replay', at, 'mp4')).toBe('record-and-replay 2026-12-09 16-05.mp4')
  expect(fileName('record-and-replay', at, 'png', 9 * 60)).toBe('record-and-replay 2026-12-09 16-05 0-09.png')
  expect(fileName('gates', new Date(2027, 0, 2, 3, 4), 'png', 75 * 60 + 30)).toBe('gates 2027-01-02 03-04 1-15.png')
  expect(fileName('gates', at, 'png', ticksFromSeconds(3599.6))).toBe('gates 2026-12-09 16-05 59-59.png')
  expect(fileName('gates', at, 'png', ticksFromSeconds(3723))).toBe('gates 2026-12-09 16-05 1-02-03.png')
})

test('AAC uses 1024 samples per buffer and keeps the short tail', () => {
  expect([...audioFrames('aac', 48_000, 2050)]).toEqual([
    { start: 0, length: 1024 },
    { start: 1024, length: 1024 },
    { start: 2048, length: 2 },
  ])
})

test('Opus uses 20 ms per buffer at the mix rate, with no empty final buffer', () => {
  expect([...audioFrames('opus', 48_000, 1920)]).toEqual([
    { start: 0, length: 960 },
    { start: 960, length: 960 },
  ])
  expect([...audioFrames('opus', 44_100, 900)]).toEqual([
    { start: 0, length: 882 },
    { start: 882, length: 18 },
  ])
})
