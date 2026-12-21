import { filters3D, moodGrades3D, type Mood3D, type Filter3D, type Grade3D } from '../grade/grade.ts'
export type SharedLook3D = {
  mood: Mood3D
  textures: 'source' | 'palette'
  textureFilter: 'nearest' | 'bilinear'
  filter: Filter3D
  grade: Grade3D
  lessMotion: boolean
}
export type RetroLook3D = SharedLook3D & {
  lighting: 'retro'
  edges: boolean
  hybridScreen: boolean
  bloom: boolean
}
export type PhysicalLook3D = SharedLook3D & {
  lighting: 'physical'
  shadowCascades: 'tier' | 1 | 2 | 3 | 4
  resolutionScale: 'dynamic' | number
  toneMap: 'ACES' | 'AgX'
}
export type LookSettings3D = RetroLook3D | PhysicalLook3D
export type LookPreset3D = keyof typeof lookPresets3D

export const lookPresets3D = {
  vintage: {
    lighting: 'retro',
    mood: 'day',
    textures: 'source',
    textureFilter: 'bilinear',
    filter: 'natural',
    grade: { sharpness: 0 },
    lessMotion: false,
    edges: false,
    hybridScreen: false,
    bloom: true,
  },
  modern: {
    lighting: 'physical',
    mood: 'day',
    textures: 'source',
    textureFilter: 'bilinear',
    filter: 'natural',
    grade: {},
    lessMotion: false,
    shadowCascades: 'tier',
    resolutionScale: 'dynamic',
    toneMap: 'ACES',
  },
} satisfies Record<string, LookSettings3D>

export type LookChanges3D = Partial<RetroLook3D> | Partial<PhysicalLook3D>
for (const preset of Object.values(lookPresets3D)) {
  Object.freeze(preset.grade)
  Object.freeze(preset)
}
Object.freeze(lookPresets3D)
const gradeRanges3D = {
  exposure: [-Infinity, Infinity],
  brilliance: [-1, 1],
  contrast: [-1, 1],
  highlights: [-1, 1],
  shadows: [-1, 1],
  whites: [-1, 1],
  blacks: [-1, 1],
  temperature: [-1, 1],
  tint: [-1, 1],
  vibrance: [-1, 1],
  saturation: [-1, 1],
  lift: [-Infinity, Infinity],
  gamma: [0.01, Infinity],
  gain: [-Infinity, Infinity],
  vignette: [0, 1],
  grain: [0, 1],
  sharpness: [0, 1],
} satisfies Record<keyof Grade3D, [number, number]>
function invalid(knob: string): never {
  throw RangeError(`Choose a valid value for "${knob}" for this lighting model.`)
}
function validate(settings: LookSettings3D) {
  const { lighting, mood, textures, textureFilter, filter, grade } = settings
  if (lighting !== 'retro' && lighting !== 'physical') invalid('lighting')
  const keys = lighting === 'retro' ? lookPresets3D.vintage : lookPresets3D.modern
  for (const key of Object.keys(settings)) if (!Object.hasOwn(keys, key)) invalid(key)
  for (const [key, value] of Object.entries(keys)) {
    if (typeof value === 'boolean' && typeof Reflect.get(settings, key) !== 'boolean') invalid(key)
  }
  if (typeof mood !== 'string' || !Object.hasOwn(moodGrades3D, mood)) invalid('mood')
  if (typeof filter !== 'string' || !Object.hasOwn(filters3D, filter)) invalid('filter')
  if (textures !== 'source' && textures !== 'palette') invalid('textures')
  if (textureFilter !== 'nearest' && textureFilter !== 'bilinear') invalid('textureFilter')
  if (lighting === 'physical') {
    const { shadowCascades, resolutionScale, toneMap } = settings
    if (!['tier', 1, 2, 3, 4].includes(shadowCascades)) invalid('shadowCascades')
    if (
      resolutionScale !== 'dynamic' &&
      (!Number.isFinite(resolutionScale) || resolutionScale < 0.5 || resolutionScale > 1)
    )
      invalid('resolutionScale')
    if (toneMap !== 'ACES' && toneMap !== 'AgX') invalid('toneMap')
  }
  if (!grade || typeof grade !== 'object' || Array.isArray(grade)) invalid('grade')
  for (const [key, value] of Object.entries(grade)) {
    if (!Object.hasOwn(gradeRanges3D, key)) invalid(key)
    const [low, high] = gradeRanges3D[key as keyof Grade3D]
    if (!Number.isFinite(value) || value < low || value > high) invalid(key)
  }
}
export function sharedLook3D({ mood, textures, textureFilter, filter, grade, lessMotion }: SharedLook3D) {
  return { mood, textures, textureFilter, filter, grade, lessMotion }
}
export function lookSettings3D(base: LookPreset3D | LookSettings3D, changes: LookChanges3D = {}): LookSettings3D {
  if (typeof base === 'string' && !Object.hasOwn(lookPresets3D, base)) invalid('preset')
  const initial = typeof base === 'string' ? lookPresets3D[base] : base
  validate(initial)
  const source =
    changes.lighting && changes.lighting !== initial.lighting
      ? { ...(changes.lighting === 'retro' ? lookPresets3D.vintage : lookPresets3D.modern), ...sharedLook3D(initial) }
      : initial
  const settings = { ...source, ...changes } as LookSettings3D
  validate(settings)
  return Object.freeze({ ...settings, grade: Object.freeze({ ...settings.grade }) })
}
