import {
  filters3D,
  type LookSettings3D,
  type PhysicalLook3D,
  type TextureSource3D,
  type BuiltScene3D,
  type FramePipeline3D,
} from '@automataframework/3d'
import { pipeline3D } from '../irradiance-volumes/pipeline.ts'
import { regionLightmaps3D } from '../lightmaps/atlas.ts'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import { moods3D } from '../tone-map/grade.ts'
import { moodSun3D } from '../sun-sky/sky.ts'

export type ModernLookOptions3D = Partial<
  Omit<ModernSettings3D, 'resolutionScale' | 'shadowCascades' | 'textureFilter' | 'film'>
> & {
  film?: Pick<NonNullable<ModernSettings3D['film']>, 'time' | 'jitter' | 'manualEV100' | 'exterior'>
  palette?: Readonly<Record<string, TextureSource3D>>
}
export function modernLook3D(initial: ModernLookOptions3D = {}) {
  const options: ModernLookOptions3D = {}
  const { pipeline, settings, rebuild } = pipeline3D(options)
  let scene: BuiltScene3D | null = null
  let revision = 0

  async function prepare(next: BuiltScene3D | null) {
    scene = next
    const current = ++revision
    const { lightField, bakedMeshes } = options
    const maps =
      bakedMeshes ?? (lightField?.lightmaps && next ? await regionLightmaps3D(lightField, next.meshes) : undefined)
    if (current !== revision) return
    if (maps) settings.bakedMeshes = maps
    else delete settings.bakedMeshes
    rebuild()
  }
  let look: PhysicalLook3D | undefined
  function materials() {
    const source = options.materials ?? {}
    settings.materials = { ...source }
    if (look?.textures === 'palette') {
      for (const [name, texture] of Object.entries(options.palette ?? {}))
        settings.materials[name] = { ...source[name], texture }
    }
    rebuild()
  }
  function configure(value: LookSettings3D) {
    if (value.lighting !== 'physical') throw Error('Modern needs physical lighting.')
    const previous = look
    look = value
    const { mood, shadowCascades, resolutionScale, textureFilter, lessMotion, toneMap, filter, grade } = value
    const atmosphere = moods3D[mood]
    const sky = moodSun3D[mood]
    settings.sun =
      options.sun ??
      (options.film?.exterior && mood === 'day'
        ? { ...sky, direction: { x: -1, y: 0.79, z: 0.61 }, kelvin: 5300 }
        : sky)
    settings.film = {
      ...atmosphere,
      ...options.film,
      filter: 'natural',
      lessMotion,
      toneMap,
      grade: { ...filters3D[atmosphere.filter], ...atmosphere.grade, ...filters3D[filter], ...grade },
    }
    Object.assign(settings, { shadowCascades, resolutionScale, textureFilter })
    if (previous?.textures !== value.textures) materials()
    if (previous?.shadowCascades !== shadowCascades) rebuild()
  }
  function update(changes: ModernLookOptions3D) {
    const toggleWater = 'water' in changes && !!changes.water !== !!options.water
    const previous = options.film
    const exterior = changes.film?.exterior ?? previous?.exterior
    Object.assign(options, changes)
    if (changes.film && previous) options.film = { ...previous, ...changes.film }
    const { film, ...sceneChanges } = changes
    Object.assign(settings, sceneChanges)
    if (film) Object.assign((settings.film ??= {}), film)
    if (look && previous?.exterior !== exterior) configure(look)
    if ('materials' in changes || 'palette' in changes) materials()
    if ('lightField' in changes || 'bakedMeshes' in changes) return prepare(scene)
    if (toggleWater || 'lightmap' in changes || 'bindProbes' in changes) rebuild()
    return Promise.resolve()
  }
  void update(initial)
  function draw(...args: Parameters<FramePipeline3D['draw']>) {
    if (options.film) Object.assign((settings.film ??= {}), options.film)
    pipeline.draw(...args)
  }
  return {
    ...pipeline,
    id: 'modern' as const,
    lighting: 'physical' as const,
    configure,
    prepare,
    update,
    draw,
    suppressShake: () => !!look?.lessMotion,
  }
}

export function modernPhase1aPipeline3D(options: Partial<ModernSettings3D> = {}) {
  return pipeline3D(options).pipeline
}
