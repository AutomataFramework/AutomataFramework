import { atmospherePresets, lookSettings, type LookSettings } from '../../../src/look/appearance-settings.ts'
import type { Mix } from './mixes.ts'

const grade = { id: 'grade', name: 'grade', on: true, settings: {} }
const palette = { id: 'ink', name: 'paletteSnap', on: true, settings: { palette: 'automata56', dither: 0.5 } }
const crt = { id: 'tube', name: 'crt', on: true, settings: {} }
const chains = { grade: [grade], paletteSnap: [grade, palette], crt: [grade, crt] }

export function stillSettings({ quality, filters, ...changes }: Mix) {
  const base = changes.lighting === 'physical' ? 'modern' : 'vintage'
  const look = lookSettings(base, { ...changes, filters: chains[filters] })
  return { look, quality, grown: settledGrowth(look) }
}

export function settledGrowth(look: LookSettings) {
  return Number(atmospherePresets[look.atmosphere]!.rain > 0)
}
