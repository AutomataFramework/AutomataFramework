// Criterion 11a: what a saved video and picture are called, how sharp the video is, and where each sound of the round
// goes in it.
import type { Ask } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { bitrateFor, fileName, soundPlan } from '../../../src/features/film/plan.ts'

const tune = (id: string): Ask => ({ track: 'music', id, options: {} })
const levels = { master: 0.5, music: 0.4, effects: 0.8, background: 0.2 }
/** `count` ticks that ask for nothing, with `asks` put in at the ticks named. */
const ticks = (count: number, asks: Record<number, Ask[]> = {}): Ask[][] =>
  Array.from({ length: count }, (_, tick) => asks[tick] ?? [])

test('the bit rate is 0.15 bits a pixel a frame at 60 frames a second: 8.3 Mbit/s at 1280 by 720', () => {
  expect(bitrateFor(1280, 720)).toBe(8_294_400)
  expect(bitrateFor(640, 360)).toBe(2_073_600)
})

test('a file is named after the game and the time; a picture adds the moment, as the bar reads it', () => {
  const at = new Date(2026, 11, 9, 16, 5)
  expect(fileName('record-and-replay', at, 'mp4')).toBe('record-and-replay 2026-12-09 16-05.mp4')
  expect(fileName('record-and-replay', at, 'png', 9 * 60)).toBe('record-and-replay 2026-12-09 16-05 0-09.png')
  expect(fileName('gates', new Date(2027, 0, 2, 3, 4), 'png', 75 * 60 + 30)).toBe('gates 2027-01-02 03-04 1-16.png')
})

test('an effect plays at its tick, at its volume under its bus and the master', () => {
  const plan = soundPlan(ticks(4, { 2: [{ id: 'jump', options: { volume: 0.5 } }] }), levels)
  expect(plan).toEqual([{ id: 'jump', at: 2 / 60, volume: 0.5 * 0.8 * 0.5, loop: false, fadeIn: false }])
})

test('an effect asked to loop plays once, however often it is asked', () => {
  const loop = { id: 'hum', options: { loop: true, bus: 'background' as const } }
  const plan = soundPlan(ticks(3, { 0: [loop], 1: [loop], 2: [loop] }), levels)
  expect(plan).toEqual([{ id: 'hum', at: 0, volume: 0.2 * 0.5, loop: true, fadeIn: false }])
})

test('music asked every tick plays once; a new track fades in as the old one fades out; a stop fades it out', () => {
  const asks = ticks(180, {})
  for (let tick = 0; tick < 60; tick += 1) asks[tick] = [tune('calm')]
  for (let tick = 60; tick < 120; tick += 1) asks[tick] = [tune('boss')]
  asks[120] = [{ track: 'music', id: undefined, options: {} }]
  expect(soundPlan(asks, levels)).toEqual([
    // Already playing when the round began: at full from its start.
    { id: 'calm', at: 0, volume: 0.4 * 0.5, loop: true, fadeIn: false, stop: 1 },
    { id: 'boss', at: 1, volume: 0.4 * 0.5, loop: true, fadeIn: true, stop: 2 },
  ])
})

test('background sound keeps to its own bus beside the music', () => {
  const plan = soundPlan(
    ticks(2, {
      0: [
        { track: 'music', id: 'calm', options: {} },
        { track: 'background', id: 'wind', options: {} },
      ],
    }),
    levels,
  )
  expect(plan).toEqual([
    { id: 'calm', at: 0, volume: 0.4 * 0.5, loop: true, fadeIn: false },
    { id: 'wind', at: 0, volume: 0.2 * 0.5, loop: true, fadeIn: false },
  ])
})
