import { filmFromLook } from '../post/grade.ts'
import type { FramePipeline3D, PlaceLamp3D } from '../../stage/pipeline.ts'
import type { TextureSource3D, BuiltScene3D } from '../../index.ts'
import type { FrameLook3D } from '../../stage/pipeline.ts'
import { pipeline3D } from '../baked-light/pipeline.ts'
import { regionLightmaps3D } from '../baked-light/atlas.ts'
import type { ModernSettings3D } from '../materials/settings.ts'

export type ModernLookOptions3D = Partial<
  Omit<
    ModernSettings3D,
    'resolutionScale' | 'shadowCascades' | 'textureFilter' | 'film' | 'passes' | 'gridLines' | 'splatSky'
  >
> & {
  film?: Pick<NonNullable<ModernSettings3D['film']>, 'time' | 'manualEV100'>
  palette?: Readonly<Record<string, TextureSource3D>>
}
export function modernPipeline3D(initial: ModernLookOptions3D & { film?: ModernSettings3D['film'] } = {}) {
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
  let look: FrameLook3D | undefined
  function materials() {
    const source = options.materials ?? {}
    settings.materials = { ...source }
    if (look?.look.textures === 'palette') {
      for (const [name, texture] of Object.entries(options.palette ?? {}))
        settings.materials[name] = { ...source[name], texture }
    }
    rebuild()
  }
  function configure(frame: FrameLook3D) {
    const previous = look
    look = frame
    const { look: value, air, passes } = frame
    const { textureFilter, splatSky = 0, gridLines = 0 } = value
    const { sun } = air
    if (options.sun) settings.sun = options.sun
    else if (sun) settings.sun = { ...sun, direction: sun.direction3D }
    else delete settings.sun
    settings.film = { ...options.film, ...filmFromLook(frame) }
    Object.assign(settings, {
      textureFilter,
      splatSky,
      gridLines,
      passes: value.passes,
      resolutionScale: passes.resolutionScale,
    })
    if (previous?.look.textures !== value.textures) materials()
    if (previous?.passes.shadowCascades !== passes.shadowCascades) rebuild()
  }
  function update(changes: ModernLookOptions3D) {
    const toggleWater = 'water' in changes && !!changes.water !== !!options.water
    const previous = options.film
    Object.assign(options, changes)
    if (changes.film && previous) options.film = { ...previous, ...changes.film }
    const { film, ...sceneChanges } = changes
    Object.assign(settings, sceneChanges)
    if (film) Object.assign((settings.film ??= {}), film)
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
    prepareLights(place: PlaceLamp3D) {
      if (options.points) settings.points = options.points.map(place)
    },
    contacts(pools: NonNullable<ModernSettings3D['contactPools']>) {
      settings.contactPools = options.contactPools ? [...options.contactPools, ...pools] : pools
    },
    configure,
    prepare,
    update,
    draw,
    suppressShake: () => !!look?.lessMotion,
  }
}
