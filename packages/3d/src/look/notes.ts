import { lobeNames } from '../materials/material.ts'
import { qualityPresets } from '../appearance/passes.ts'
import { files } from '../look-presets/files.ts'
import { traceTable, type Setting, type MissingInput } from './later/rules.ts'
import type { LookSettings, PassSettings } from '../appearance/types.ts'
import { look as lookKind, removedScreen } from '../appearance/schema.ts'
export { traceTable }
type Reductions = readonly { pass: string; reason: string }[]
export function frameNotes(
  look: LookSettings,
  selection: { passes(): PassSettings; lowered(): Reductions },
  level: keyof typeof qualityPresets,
  photo: boolean,
  dropped: boolean,
) {
  return passNotes3D(look, selection.passes(), qualityPresets[level], photo, dropped, selection.lowered())
}

export function passNotes3D(
  look: LookSettings,
  passes: PassSettings,
  defaults?: PassSettings,
  photo = false,
  droppedPasses = false,
  lowered: Reductions = [],
) {
  const column = look.lighting === 'plain' ? 'plain' : 'engine'
  const unread: string[] = []
  const omitted: Record<string, MissingInput> = {}
  if (column === 'plain' && passes.areaLights)
    omitted.areaLights = { node: 'areaLights', reason: 'Plain omits area lights.' }
  if (passes.materialLobes && look.lighting !== 'physical') {
    unread.push('materialLobes')
    for (const node of lobeNames) omitted[node] = { node, reason: 'Requires physical lighting.' }
  }
  if (column === 'engine' && passes.lightShafts === 'screen') {
    if (passes.volumetricFog === 'froxel' && passes.fogModel === 'height')
      omitted.lightShafts = { node: 'light-shafts', reason: 'froxel' }
    else if (!passes.shadowCascades || passes.sunShadow === 'off')
      omitted.lightShafts = { node: 'light-shafts', input: 'sun shadow' }
  }
  if (droppedPasses)
    omitted.materialPasses = { node: 'materialPasses', reason: 'Material link exceeds the pass or draw limit.' }
  const motion = lowered.find(({ pass }) => pass === 'motionBlur')
  if (motion) omitted.motionBlur = { node: 'motion-blur', reason: motion.reason }
  if (photo) omitted.focus = { node: 'focus', reason: 'Depth of field arrives in M4B.6.' }
  for (const key of Object.keys(traceTable) as Setting[]) {
    if (!Object.hasOwn(passes, key) && !Object.hasOwn(look, key)) continue
    const rule = traceTable[key][column]
    const note = typeof rule === 'function' ? rule(passes, defaults) : rule
    if (note === 'unread' || (typeof note === 'object' && note.unread)) unread.push(key)
    if (typeof note === 'object') omitted[key] = note.omitted
  }
  const first = passes.post === 'screen' ? Object.keys(passes).filter((key) => unread.includes(key)) : []
  if (look.gridLines) unread.push('resolutionScale', 'minimumScale')
  else if (look.gridLines === 0 || passes.lineDistance || passes.lineScale !== 1)
    unread.push('lineScale', 'lineDistance')
  return { unread: [...new Set([...first, ...unread])], omitted }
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
      const defaults = files.vintage.passes[level as keyof typeof files.vintage.passes]
      if (
        look.preset === 'vintage' &&
        Object.hasOwn(defaults, key) &&
        Reflect.get(defaults, key) === Reflect.get(passes, key)
      )
        continue
      const path = 'passes.' + level + '.' + key
      const missing = omitted[key]
      if (missing?.reason) notes.add(path + ': omitted ' + missing.node + '. ' + missing.reason)
      else if (missing) notes.add(path + ': omitted ' + missing.node + ' (missing input "' + missing.input + '").')
      if (unread.includes(key)) notes.add(path + ' is unread.')
    }
  }
  if (Object.hasOwn(file, removedScreen)) notes.add(removedScreen + ' was removed.')
  return [...notes]
}
