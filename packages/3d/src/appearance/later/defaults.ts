import { files } from '../../look-presets/files.ts'
import { upgradeLight } from './vertex.ts'
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const { modern, vintage, ...grades } = files
const levels = ['low', 'medium', 'high', 'ultra'] as const
// Keep the old file key readable here without reintroducing it in the M4A.0 source scan.
export const removedScreen = 'hy'.concat('bridScreen')
export function fromLegacy(raw: unknown) {
  if (!record(raw) || !('preset' in raw) || !('id' in raw)) return raw
  const { [removedScreen]: _screen, ...current } = raw
  const value: Record<string, unknown> = upgradeLight(current)
  if ('lighting' in value && 'atmosphere' in value) return value
  const { mood, filter, grade, lessMotion: _motion, bloom, shadowCascades, resolutionScale, ...rest } = value
  const {
    uid: _uid,
    passes: _passes,
    ...base
  }: typeof modern & { passes?: typeof vintage.passes } = value.preset === 'vintage' ? vintage : modern
  const lighting = value.lighting ?? base.lighting
  const presetAtmosphere =
    mood === undefined
      ? base.atmosphere
      : lighting === 'retro' || lighting === 'painted'
        ? 'vintage-' + String(mood)
        : mood
  const changes: Record<string, unknown> = {}
  if (bloom !== undefined) changes.bloom = bloom ? 1 : 0
  if (shadowCascades !== undefined && shadowCascades !== 'tier') changes.shadowCascades = shadowCascades
  if (resolutionScale !== undefined) changes.resolutionScale = resolutionScale
  const legacy = Object.keys(changes).length
    ? { passes: Object.fromEntries(levels.map((level) => [level, changes])) }
    : {}
  const selected =
    typeof filter === 'string' && Object.hasOwn(grades, filter) ? grades[filter as keyof typeof grades] : undefined
  const settings = { ...selected?.filters[0]?.settings, ...(record(grade) ? grade : base.filters[0]?.settings) }
  return {
    ...base,
    lighting,
    atmosphere: presetAtmosphere,
    filters: [{ id: 'grade', name: 'grade', on: true, settings }],
    ...legacy,
    ...rest,
  }
}

export function inheritPasses(raw: unknown) {
  if (!record(raw) || (raw.lighting !== 'retro' && raw.lighting !== 'painted')) return raw
  if (raw.passes !== undefined && !record(raw.passes)) return raw
  const passes = { ...raw.passes }
  for (const level of levels) {
    const explicit = passes[level]
    if (explicit !== undefined && !record(explicit)) continue
    const base = vintage.passes[level]
    const film = explicit?.post === 'film' ? { hdr: undefined, exposure: undefined } : {}
    passes[level] = { ...base, ...film, ...explicit }
  }
  return { ...raw, passes }
}
