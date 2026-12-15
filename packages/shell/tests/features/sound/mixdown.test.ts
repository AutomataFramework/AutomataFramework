// Criterion 11a: where each sound of a round goes in its video.
import type { Ask } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { soundPlan } from '../../../src/features/sound/mixdown.ts'

const tune = (id: string): Ask => ({ track: 'music', id, options: {} })
const levels = { master: 0.5, music: 0.4, effects: 0.8, background: 0.2 }
/** `count` ticks that ask for nothing, with `asks` put in at the ticks named. */
const ticks = (count: number, asks: Record<number, Ask[]> = {}): Ask[][] =>
  Array.from({ length: count }, (_, tick) => asks[tick] ?? [])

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
