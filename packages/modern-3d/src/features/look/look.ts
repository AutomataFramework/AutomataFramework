import type { BuiltScene3D, FramePipeline3D } from '@automataframework/3d'
import { pipeline3D } from '../irradiance-volumes/pipeline.ts'
import { regionLightmaps3D } from '../lightmaps/atlas.ts'
import type { ModernSettings3D } from '../material-settings/settings.ts'
import { moods3D } from '../tone-map/grade.ts'
import { moodSun3D } from '../sun-sky/sky.ts'

export type ModernLookOptions3D = Partial<ModernSettings3D> & {
  mood?: keyof typeof moods3D
  atmosphere?: keyof typeof moods3D
  lessMotion?: () => boolean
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
  function update(changes: ModernLookOptions3D) {
    const mood = changes.mood ?? changes.atmosphere
    const toggleWater = 'water' in changes && !!changes.water !== !!options.water
    const previous = options.film
    Object.assign(options, changes)
    if (mood) {
      const sky = moodSun3D[mood]
      const outside = changes.film?.exterior ?? previous?.exterior
      options.sun =
        changes.sun ??
        (outside && mood === 'day' ? { ...sky, direction: { x: -1, y: 0.79, z: 0.61 }, kelvin: 5300 } : sky)
      options.film = { ...previous, ...moods3D[mood], ...changes.film }
    }
    Object.assign(settings, changes)
    if (options.sun) settings.sun = options.sun
    if ('lightField' in changes || 'bakedMeshes' in changes) return prepare(scene)
    if ('materials' in changes || toggleWater || 'lightmap' in changes || 'bindProbes' in changes) rebuild()
    return Promise.resolve()
  }
  const suppressShake = () => !!(options.lessMotion?.() || options.film?.lessMotion)
  void update(initial)
  function draw(...args: Parameters<FramePipeline3D['draw']>) {
    const film = options.film ?? {}
    settings.film = suppressShake() ? { ...film, lessMotion: true } : film
    pipeline.draw(...args)
  }
  return { ...pipeline, id: 'modern' as const, prepare, update, draw, suppressShake }
}

export function modernPhase1aPipeline3D(options: Partial<ModernSettings3D> = {}) {
  return pipeline3D(options).pipeline
}
