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
const post = (rule: Rule): Row => ({ plain: 'read', retro: rule, physical: rule })
const film = post((passes) => (passes.post === 'film' ? 'read' : 'unread'))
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
  vertexSnap: allLights,
  affineWarp: allLights,
  ditherFades: allLights,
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
  contactShadows: post((passes, defaults) =>
    passes.post === 'screen' && (!defaults || passes.contactShadows)
      ? { omitted: { node: 'contact-shadows', reason: 'Contact shadows need the film sun term.' }, unread: false }
      : 'read',
  ),
  bloom: allLights,
  antiAliasing: post((passes) =>
    passes.post === 'film'
      ? 'read'
      : passes.antiAliasing === 'temporal'
        ? {
            omitted: {
              node: 'temporal-aa',
              input: 'velocity',
              reason: 'Temporal anti-aliasing needs the film velocity target.',
            },
            unread: true,
          }
        : 'unread',
  ),
  hdr: film,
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
  exposure: post((passes) =>
    passes.post === 'screen'
      ? 'unread'
      : !passes.bloom && passes.exposure === 'bloom-histogram'
        ? { omitted: { node: 'histogram', input: 'bloom-down-1' }, unread: false }
        : 'read',
  ),
  jitter: film,
  splatSky: { plain: 'read', retro: 'unread', physical: 'read' },
  toneMap: film,
  pixelRatio: allLights,
  resolutionScale: allLights,
  minimumScale: film,
}
