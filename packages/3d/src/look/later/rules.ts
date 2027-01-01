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
const lit = (rule: Rule): Row => ({ plain: 'read', retro: rule, physical: rule })
const film = lit((passes) => (passes.post === 'film' ? 'read' : 'unread'))
const cascades = lit((passes) => (passes.sunShadow === 'cascades' ? 'read' : 'unread'))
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
  shadowCascades: lit((passes) =>
    passes.sunShadow === 'cascades' || (passes.sunShadow === 'map' && !passes.shadowCascades) ? 'read' : 'unread',
  ),
  shadowReach: cascades,
  localShadows: allLights,
  shadowSize: cascades,
  shadowTaps: lit((passes) =>
    passes.sunShadow === 'cascades' || (passes.sunShadow === 'map' && passes.softShadows) ? 'read' : 'unread',
  ),
  lights: allLights,
  clusteredLights: { plain: 'read', retro: 'unread', physical: 'read' },
  skyCubeSize: allLights,
  lightFieldCoefficients: { plain: 'read', retro: 'unread', physical: 'read' },
  ambientOcclusion: allLights,
  contactShadows: lit((passes, defaults) =>
    passes.post === 'screen' && (!defaults || passes.contactShadows)
      ? { omitted: { node: 'contact-shadows', reason: 'Contact shadows need the film sun term.' }, unread: false }
      : 'read',
  ),
  bloom: allLights,
  antiAliasing: lit((passes) =>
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
  refraction: allLights,
  caustics: lit(water),
  waves: lit(water),
  specularOcclusion: {
    plain: 'read',
    retro: (passes) => (passes.specularAntiAliasing ? 'read' : 'unread'),
    physical: (passes) => (passes.specularAntiAliasing || passes.ambientOcclusion !== 'off' ? 'read' : 'unread'),
  },
  exposure: lit((passes) =>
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
