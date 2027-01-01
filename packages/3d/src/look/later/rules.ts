import { allLights, laterNotes } from './notes.ts'
import type { LookSettings, PassSettings } from '../../appearance/types.ts'

type OptionalLookKey = {
  [Key in keyof LookSettings]-?: undefined extends LookSettings[Key] ? Key : never
}[keyof LookSettings]
export type Setting = keyof PassSettings | OptionalLookKey | 'edges' | 'toneMap' | 'passes'
export type MissingInput = { node: string; input?: string; reason?: string }
type Note = 'read' | 'unread' | { omitted: MissingInput; unread: boolean }
type Rule = Note | ((passes: PassSettings, defaults?: PassSettings) => Note)
type Row = Record<'plain' | 'retro' | 'physical', Rule>
const temporal: Rule = (passes) => (passes.antiAliasing === 'temporal' ? 'read' : 'unread')
const water: Rule = (passes) => (passes.refraction ? 'read' : 'unread')

export const traceTable: Record<Setting, Row> = {
  ...laterNotes,
  uid: allLights,
  passes: allLights,
  paletteTable: allLights,
  lineScale: allLights,
  lineDistance: allLights,
  gridLines: allLights,
  edges: allLights,
  outlineSeams: allLights,
  bloomKeys: { plain: 'unread', retro: 'read', physical: 'read' },
  ditherFades: { plain: 'read', retro: 'read', physical: 'unread' },
  translucentSplats: allLights,
  shadowCascades: { plain: 'read', retro: 'unread', physical: 'read' },
  shadowReach: { plain: 'read', retro: 'unread', physical: 'read' },
  localShadows: { plain: 'read', retro: 'unread', physical: 'read' },
  shadowSize: { plain: 'read', retro: 'unread', physical: 'read' },
  shadowTaps: { plain: 'read', retro: 'unread', physical: 'read' },
  lights: allLights,
  clusteredLights: { plain: 'read', retro: 'unread', physical: 'read' },
  skyCubeSize: { plain: 'read', retro: 'unread', physical: 'read' },
  lightFieldCoefficients: { plain: 'read', retro: 'unread', physical: 'read' },
  ambientOcclusion: allLights,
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
  bloom: allLights,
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
  pixelRatio: allLights,
  resolutionScale: allLights,
  minimumScale: {
    plain: 'read',
    retro: 'unread',
    physical: (passes) => (passes.resolutionScale === 'dynamic' ? 'read' : 'unread'),
  },
}
