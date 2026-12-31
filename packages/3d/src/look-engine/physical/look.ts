import { stockSceneFiles } from '../../look/stock.ts'
import { defaultSplatLod } from '../../figure-draw/render/shared.ts'
import { lampFrame } from '../../light/lamps.ts'
import { filmFromLook } from '../../film/post/grade.ts'
import type { PlaceLamp3D, LookState } from '../../look-definition/definition.ts'
import type { TextureSource, BuiltScene } from '../../index.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import { physicalAssets, physicalStages, sources } from './nodes.ts'
import { dynamicResolution, resolutionFeedback } from '../../film/tiers/scale.ts'
import { frameClock3D } from '../../film/tiers/time.ts'
import type { QualityLevel } from '@automataframework/core'
import { regionLightmaps } from '../../physical/baked-light/atlas.ts'
import type { PhysicalSettings } from '../../physical/materials/settings.ts'

/** Configures the modern lighting and display pipeline. */
export type PhysicalLookOptions = Partial<
  Omit<
    PhysicalSettings,
    'resolutionScale' | 'shadowCascades' | 'textureFilter' | 'film' | 'passes' | 'gridLines' | 'splatSky'
  >
> & {
  film?: Pick<NonNullable<PhysicalSettings['film']>, 'time' | 'manualEV100'>
  palette?: Readonly<Record<string, TextureSource>>
}
export function physicalState3D(initial: PhysicalLookOptions & { film?: PhysicalSettings['film'] } = {}): LookState & {
  update(changes: PhysicalLookOptions): Promise<void>
  frameTime: ReturnType<typeof resolutionFeedback>['frameTime']
} {
  const options: PhysicalLookOptions = {}
  const settings: PhysicalSettings = { splatLod: { ...defaultSplatLod } }
  const selection = lampFrame('physical')
  let stageShadows = 0
  let lamps: PhysicalSettings['points']
  let defaultSun: PhysicalSettings['sun']
  let version = 0
  const rebuild = () => version++
  let active: QualityLevel = 'medium',
    scale = 1
  const { frameTime, reset } = resolutionFeedback(settings, (tier, factor) => {
    active = tier
    scale = factor
  })
  let clock: ReturnType<typeof frameClock3D> | undefined
  let scene: BuiltScene | null = null
  let revision = 0

  async function prepare(next: BuiltScene | null) {
    scene = next
    const current = ++revision
    const { lightField, bakedMeshes } = options
    const maps =
      bakedMeshes ?? (lightField?.lightmaps && next ? await regionLightmaps(lightField, next.meshes) : undefined)
    if (current !== revision) return
    if (maps) settings.bakedMeshes = maps
    else delete settings.bakedMeshes
    rebuild()
  }
  let look: FrameLook3D | undefined
  function materialsFor(frame: FrameLook3D | undefined) {
    const source = options.materials ?? {}
    const result = { ...source }
    if (frame?.look.textures === 'palette') {
      for (const [name, texture] of Object.entries(options.palette ?? {})) result[name] = { ...source[name], texture }
    }
    return result
  }
  function materials() {
    settings.materials = materialsFor(look)
    rebuild()
  }
  function frameSettings({ look: appearance, air, passes }: FrameLook3D) {
    const { textureFilter, splatSky = 0, gridLines = 0 } = appearance
    const { sun } = air
    return {
      sun: options.sun ?? (sun && { ...sun, direction: sun.direction3D }),
      textureFilter,
      splatSky,
      gridLines,
      passes: appearance.passes,
      resolutionScale: passes.resolutionScale,
    }
  }
  function configure(frame: FrameLook3D) {
    const previous = look
    look = frame
    Object.assign(settings, frameSettings(frame))
    defaultSun = settings.sun
    settings.film = { ...options.film, ...filmFromLook(frame) }
    if (previous?.look.textures !== frame.look.textures) materials()
    if (previous?.passes.shadowCascades !== frame.passes.shadowCascades) rebuild()
  }
  function update(changes: PhysicalLookOptions) {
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
  let assets: ReturnType<typeof physicalAssets> | undefined
  const nodes: LookState['nodes'] = (owner, appearance, passes, orthographic = false) => {
    assets ??= physicalAssets(owner, passes, settings, scene)
    return physicalStages(owner, passes, settings, scene, false, assets, orthographic, appearance.edges, () => look)
  }
  return {
    nodes,
    secondaryNodes(owner, current, orthographic, selected) {
      const frame = current()
      const { passes, look: appearance } = frame
      const view: PhysicalSettings = Object.create(settings, {
        film: { get: () => ({ ...options.film, ...filmFromLook(current()) }) },
      })
      if (!selected) Object.assign(view, frameSettings(frame), { materials: materialsFor(frame) })
      return physicalStages(owner, passes, view, scene, false, undefined, orthographic, appearance.edges, current)
    },
    sources,
    releaseScene() {
      assets?.cache.destroy()
      assets = undefined
    },
    splatLod: () => settings.splatLod,
    frameTime,
    revision: () => version,
    activeQuality: () => active,
    scale: () => scale,
    activate(level: QualityLevel, webgpu: boolean, now: () => number) {
      active = level
      scale = 1
      reset(
        active,
        dynamicResolution(active, {
          ...options,
          get passes() {
            return settings.passes
          },
          webgpu,
        }),
      )
      clock = frameClock3D(true, { ...options, now: options.now ?? now }, frameTime)
    },
    begin() {
      clock?.begin()
      if (options.film) Object.assign((settings.film ??= {}), options.film)
    },
    end() {
      clock?.end()
    },

    prepareLights(place: PlaceLamp3D) {
      selection.owned = options.points?.length ?? 0
      if (options.points) settings.points = lamps = options.points.map(place)
    },
    lampFrame: selection,
    stageLights(lights, cards) {
      const sun = lights.find((light) => light.type === 'sun')
      if (sun) settings.sun = { ...sun, direction: sun.direction3D }
      else if (defaultSun) settings.sun = defaultSun
      else delete settings.sun
      const { time, lessMotion } = settings.film ?? {}
      const next = selection.select(lights, cards, lamps ?? options.points, look?.passes.lights, time, lessMotion)
      const count = shadows(next)
      if (count !== stageShadows) rebuild()
      stageShadows = count
      settings.points = next
    },
    contacts(pools: NonNullable<PhysicalSettings['contactPools']>) {
      settings.contactPools = options.contactPools ? [...options.contactPools, ...pools] : pools
    },
    configure,
    async prepare(current, read) {
      await prepare(await stockSceneFiles(current, read))
    },
    update,
  }
}

const shadows = (items: NonNullable<PhysicalSettings['points']>) => items.filter((item) => item.shadow).length
