import type { LookSettings, PassSettings } from '../appearance/types.ts'
import { look as lookKind, removedScreen } from '../appearance/schema.ts'

export function passNotes3D(look: LookSettings, passes: PassSettings, defaults?: PassSettings) {
  const unread: string[] = []
  const omitted: Record<string, { node: string; input: string }> = {}
  if (look.lighting === 'retro') {
    for (const key of Object.keys(passes))
      if (!['bloom', 'pixelRatio', 'resolutionScale'].includes(key)) unread.push(key)
    if (passes.ambientOcclusion !== 'off') omitted.ambientOcclusion = { node: 'ambient-occlusion', input: 'normal' }
    if (passes.antiAliasing === 'temporal') omitted.antiAliasing = { node: 'temporal-aa', input: 'velocity' }
    if (passes.refraction) omitted.refraction = { node: 'clear-and-water', input: 'shadows' }
    unread.push('jitter', 'splatSky', 'toneMap')
  } else if (look.lighting === 'physical') {
    unread.push('edges', 'ditherFades')
    if (!passes.refraction) unread.push('caustics', 'waves')
    if (passes.ambientOcclusion === 'off') unread.push('specularOcclusion')
    if (passes.antiAliasing !== 'temporal') unread.push('jitter')
    if (passes.resolutionScale !== 'dynamic') unread.push('minimumScale')
    if (!passes.bloom && passes.exposure === 'bloom-histogram')
      omitted.exposure = { node: 'histogram', input: 'bloom-down-1' }
  }
  if (look.gridLines) unread.push('resolutionScale', 'minimumScale')
  if (defaults && look.lighting === 'retro')
    for (const key of Object.keys(omitted) as (keyof PassSettings)[])
      if (passes[key] === defaults[key]) delete omitted[key]
  return {
    unread: [...new Set(unread)].filter((key) => Object.hasOwn(passes, key) || Object.hasOwn(look, key)),
    omitted,
  }
}

/**
 * Collects notes about a valid look configuration.
 * @param raw - Unparsed look settings.
 */
export function lookNotes(raw: unknown) {
  const result = lookKind.schema.safeParse(lookKind.fromLegacy!(raw))
  if (!result.success) return []
  const look = result.data
  const file = raw as Partial<LookSettings>
  const notes = new Set<string>()
  for (const [level, passes] of Object.entries(look.passes)) {
    const { unread, omitted } = passNotes3D(look, passes)
    for (const key of unread) {
      if (
        !Object.hasOwn(passes, key) &&
        Object.hasOwn(file, key) &&
        !(key === 'edges' && !file.edges) &&
        !(key === 'toneMap' && file.toneMap === 'none')
      )
        notes.add(key + ' is unread.')
    }
    for (const key of Object.keys(file.passes?.[level as keyof typeof look.passes] ?? {})) {
      const path = 'passes.' + level + '.' + key
      const missing = omitted[key]
      if (missing) notes.add(path + ': omitted ' + missing.node + ' (missing input "' + missing.input + '").')
      if (unread.includes(key)) notes.add(path + ' is unread.')
    }
  }
  if (Object.hasOwn(file, removedScreen)) notes.add(removedScreen + ' was removed.')
  return [...notes]
}
