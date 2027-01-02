import type { Level } from '../levels.ts'

/** The colours of a level: its sky from top to horizon, the coast behind it, its water and its light. */
export type Mood = {
  sky: readonly [string, string, string]
  sun?: { colour: string; x: number; y: number; size: number }
  hills: string
  stacks: string
  farSea: string
  water: string
  deep: string
  foam: string
  weed: string
  light: { colour: string; strength: number }
  lantern: number
}

export const moods: Readonly<Record<Level['mood'], Mood>> = {
  dawn: {
    sky: ['#4b6cb0', '#f08a8a', '#ffd9a0'],
    sun: { colour: '#fff0c0', x: 176, y: 118, size: 22 },
    hills: '#a86f8f',
    stacks: '#6d5480',
    farSea: '#d98a8a',
    water: '#1f8f9e',
    deep: '#14566f',
    foam: '#e9fff4',
    weed: '#c86f6a',
    light: { colour: '#fff2e6', strength: 1 },
    lantern: 0,
  },
  noon: {
    sky: ['#3aa0d8', '#7fd0e6', '#e4f7dc'],
    sun: { colour: '#fffbe0', x: 60, y: 34, size: 16 },
    hills: '#7fc0b8',
    stacks: '#4d98a0',
    farSea: '#4fb8c8',
    water: '#1ba6a6',
    deep: '#0f6f86',
    foam: '#ffffff',
    weed: '#4fae7a',
    light: { colour: '#ffffff', strength: 1 },
    lantern: 0,
  },
  cave: {
    sky: ['#0e1130', '#161c42', '#1f2a55'],
    hills: '#1a2149',
    stacks: '#141a3c',
    farSea: '#182350',
    water: '#1f7f9a',
    deep: '#123f66',
    foam: '#a8f0ea',
    weed: '#4fb6a6',
    light: { colour: '#8f9cec', strength: 0.86 },
    lantern: 1,
  },
  dusk: {
    sky: ['#3b2a6e', '#d0587e', '#ffb36b'],
    sun: { colour: '#ffd9a0', x: 120, y: 136, size: 30 },
    hills: '#7d3f72',
    stacks: '#4e2a5e',
    farSea: '#b0567e',
    water: '#5a4fb0',
    deep: '#35307c',
    foam: '#ffd9e6',
    weed: '#e07a6a',
    light: { colour: '#ffe0d8', strength: 0.92 },
    lantern: 0.3,
  },
  storm: {
    sky: ['#1b2433', '#34465a', '#6f8790'],
    hills: '#33475a',
    stacks: '#243444',
    farSea: '#3c5868',
    water: '#2f7f8c',
    deep: '#1c4a5c',
    foam: '#e0f4f0',
    weed: '#7fa08c',
    light: { colour: '#b8cce0', strength: 0.78 },
    lantern: 0.7,
  },
  night: {
    sky: ['#0a0d2a', '#1a1f52', '#3d3f86'],
    sun: { colour: '#e8ecff', x: 182, y: 52, size: 13 },
    hills: '#232a62',
    stacks: '#181c48',
    farSea: '#262d68',
    water: '#2c6fae',
    deep: '#1a3a74',
    foam: '#d6e6ff',
    weed: '#7a86d6',
    light: { colour: '#97a3f4', strength: 0.8 },
    lantern: 1,
  },
}
