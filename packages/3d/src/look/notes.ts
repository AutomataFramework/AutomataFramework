import type { LookSettings, PassSettings } from '../appearance/types.ts'
import { look as lookKind, removedScreen } from '../appearance/schema.ts'

type OptionalLookKey = {
  [Key in keyof LookSettings]-?: undefined extends LookSettings[Key] ? Key : never
}[keyof LookSettings]
type Setting = keyof PassSettings | OptionalLookKey | 'edges' | 'toneMap' | 'passes'
type MissingInput = { node: string; input?: string; reason?: string }
type Note = 'read' | 'unread' | { omitted: MissingInput; unread: boolean }
type Rule = Note | ((passes: PassSettings, defaults?: PassSettings) => Note)
type Row = Record<'plain' | 'retro' | 'physical', Rule>

const temporal: Rule = (passes) => (passes.antiAliasing === 'temporal' ? 'read' : 'unread')
const water: Rule = (passes) => (passes.refraction ? 'read' : 'unread')

export const traceTable: Record<Setting, Row> = {
  uid: { plain: 'read', retro: 'read', physical: 'read' },
  passes: { plain: 'read', retro: 'read', physical: 'read' },
  paletteTable: { plain: 'read', retro: 'read', physical: 'read' },
  lineScale: { plain: 'read', retro: 'read', physical: 'read' },
  lineDistance: { plain: 'read', retro: 'read', physical: 'read' },
  gridLines: { plain: 'read', retro: 'read', physical: 'read' },
  edges: { plain: 'read', retro: 'read', physical: 'read' },
  outlineSeams: { plain: 'read', retro: 'read', physical: 'read' },
  bloomKeys: { plain: 'unread', retro: 'read', physical: 'read' },
  ditherFades: { plain: 'read', retro: 'read', physical: 'unread' },
  translucentSplats: { plain: 'read', retro: 'read', physical: 'read' },
  shadowCascades: { plain: 'read', retro: 'unread', physical: 'read' },
  shadowReach: { plain: 'read', retro: 'unread', physical: 'read' },
  localShadows: { plain: 'read', retro: 'unread', physical: 'read' },
  shadowSize: { plain: 'read', retro: 'unread', physical: 'read' },
  shadowTaps: { plain: 'read', retro: 'unread', physical: 'read' },
  lights: { plain: 'read', retro: 'read', physical: 'read' },
  clusteredLights: { plain: 'read', retro: 'unread', physical: 'read' },
  skyCubeSize: { plain: 'read', retro: 'unread', physical: 'read' },
  lightFieldCoefficients: { plain: 'read', retro: 'unread', physical: 'read' },
  ambientOcclusion: { plain: 'read', retro: 'read', physical: 'read' },
  contactShadows: {
    plain: 'read',
    retro: (passes, defaults) =>
      !defaults || passes.contactShadows
        ? {
            omitted: {
              node: 'contact-shadows',
              reason: 'Needs the sun term, which the retro forward pass alone holds.',
            },
            unread: false,
          }
        : 'read',
    physical: 'read',
  },
  bloom: { plain: 'read', retro: 'read', physical: 'read' },
  antiAliasing: {
    plain: 'read',
    retro: (passes, defaults) =>
      passes.antiAliasing === 'temporal' && defaults?.antiAliasing !== 'temporal'
        ? { omitted: { node: 'temporal-aa', input: 'velocity' }, unread: true }
        : 'unread',
    physical: 'read',
  },
  hdr: { plain: 'read', retro: 'unread', physical: 'read' },
  refraction: {
    plain: 'read',
    retro: (passes, defaults) =>
      passes.refraction && !defaults?.refraction
        ? { omitted: { node: 'clear-and-water', input: 'shadows' }, unread: true }
        : 'unread',
    physical: 'read',
  },
  caustics: { plain: 'read', retro: 'unread', physical: water },
  waves: { plain: 'read', retro: 'unread', physical: water },
  specularOcclusion: {
    plain: 'read',
    retro: 'unread',
    physical: (passes) => (passes.ambientOcclusion === 'off' ? 'unread' : 'read'),
  },
  exposure: {
    plain: 'read',
    retro: 'unread',
    physical: (passes) =>
      !passes.bloom && passes.exposure === 'bloom-histogram'
        ? { omitted: { node: 'histogram', input: 'bloom-down-1' }, unread: false }
        : 'read',
  },
  jitter: { plain: 'read', retro: 'unread', physical: temporal },
  splatSky: { plain: 'read', retro: 'unread', physical: 'read' },
  toneMap: { plain: 'read', retro: 'unread', physical: 'read' },
  pixelRatio: { plain: 'read', retro: 'read', physical: 'read' },
  resolutionScale: { plain: 'read', retro: 'read', physical: 'read' },
  minimumScale: {
    plain: 'read',
    retro: 'unread',
    physical: (passes) => (passes.resolutionScale === 'dynamic' ? 'read' : 'unread'),
  },
}

const settings = Object.keys(traceTable) as Setting[]

export function passNotes3D(look: LookSettings, passes: PassSettings, defaults?: PassSettings, photo = false) {
  const lighting = look.lighting === 'retro' ? 'retro' : look.lighting === 'physical' ? 'physical' : 'plain'
  const unread: string[] = []
  const omitted: Record<string, MissingInput> = {}
  if (photo) omitted.focus = { node: 'focus', reason: 'Depth of field arrives in M4B.6.' }
  for (const key of settings) {
    if (!Object.hasOwn(passes, key) && !Object.hasOwn(look, key)) continue
    const rule = traceTable[key][lighting]
    const note = typeof rule === 'function' ? rule(passes, defaults) : rule
    if (note === 'read') continue
    if (note === 'unread' || note.unread) unread.push(key)
    if (note !== 'unread') omitted[key] = note.omitted
  }
  // Retro traces list passes in the order supplied, before look settings and grid overrides.
  const first = lighting === 'retro' ? Object.keys(passes).filter((key) => unread.includes(key)) : []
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
