import type { RenderType, ScreenFilter } from '@automataframework/core'
import { surfaceSettings } from '../surface/grade.ts'
import { mesh, splat } from '../../shaders/forward/family.ts'
import { figureStyle } from '../../render-graph/figures.ts'
import { lightVolumes } from '../../light-volumes/node.ts'
import { attachment } from '../../geometry/attachment.ts'
import { lampFrame, shadowCount, type LookLamp } from '../../light/lamps.ts'
import { stockSceneFiles, overrideStockMaps } from '../../look/stock.ts'
import { stockPalette } from '../../look/palette.ts'
import type { BuiltScene } from '../../draw/list.ts'
import type { LookSettings, PassSettings } from '../../appearance/types.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import type { LookState } from '../../look-definition/definition.ts'
import { defaultSplatLod } from '../../figure-draw/render/shared.ts'
import type { PhysicalSettings } from '../surface/settings.ts'
import type { RetroSettings } from '../grid/settings.ts'
import type { Options } from '../grid/adapter.ts'
import type { PhysicalLookOptions } from '../physical/look.ts'
import { frameTiming } from '../quality/time.ts'
import { lookFeatures, type LookFeatures } from '../features/features.ts'
type Physical = typeof import('../physical/nodes.ts')
type Retro = typeof import('../retro/nodes.ts')
type Owner = RenderType<'owner'>
type Changes = { retro?: Options; physical?: PhysicalLookOptions }
export type GraphContext = {
  stages: Retro | Physical
  figures?: LookState['figures']
  appearance: LookSettings
  passes: PassSettings
  scene: BuiltScene | null
  retro: RetroSettings
  physical: PhysicalSettings
  assets: ReturnType<Physical['physicalAssets']> | undefined
  orthographic: boolean
  secondary: boolean
  current(): FrameLook3D | undefined
}
type Open = ({ retro: Options; stages: Retro } | { physical: PhysicalLookOptions; stages: Physical }) & {
  owner?: Owner
  built?: BuiltScene | null
  filter?: ScreenFilter
  alternate?: (() => Promise<Open>) | undefined
  build(owner: Owner, features: LookFeatures, context: GraphContext): ReturnType<LookState['nodes']>
}
type Runtime = LookState & {
  single?: boolean
  settings: RetroSettings
  update(changes: Changes): Promise<void>
  frameTime?: (milliseconds: number) => void
  register(entry: Open): void
} & Required<Pick<LookState, 'configure' | 'prepareLights' | 'stageLights'>>

const pending = attachment<Owner, { state: Runtime; retro: boolean }>()
export function lookState(entry: Open) {
  const { owner } = entry
  const retro = 'retro' in entry
  const previous = owner && pending.get(owner)
  if (owner && previous && previous.retro !== retro) {
    pending.delete(owner)
    previous.state.register(entry)
    return previous.state
  }
  const state = createState(entry)
  if (owner) pending.set(owner, { state, retro })
  return state
}

const directedSun = (sun: FrameLook3D['air']['sun']) => sun && { ...sun, direction: sun.direction3D }
function createState(entry: Open): Runtime {
  const retro: Options = {}
  const physical: PhysicalLookOptions = {}
  let grid: RetroSettings & { staged?: readonly LookLamp[] }
  let screen: Retro | undefined, studio: Physical | undefined
  const film: PhysicalSettings = { splatLod: { ...defaultSplatLod } }
  const lamps = { retro: lampFrame('retro'), physical: lampFrame('physical') }
  const placed: Partial<Record<keyof typeof lamps, LookLamp[]>> = {}
  const filters: ScreenFilter[] = []
  const sources: NonNullable<LookState['sources']>[number][] = []
  let palette: ReturnType<typeof stockPalette>
  let scene = entry.built ?? null
  let gridScene = scene
  let assets: ReturnType<Physical['physicalAssets']> | undefined
  let currentFrame: FrameLook3D | undefined
  let lighting: keyof typeof lamps = 'retro' in entry ? 'retro' : 'physical'
  let stageShadows = 0,
    version = 0,
    revision = 0
  let stagedSceneSun: ReturnType<typeof directedSun>
  let defaultSun: PhysicalSettings['sun']
  let gridSun: RetroSettings['sun']
  let textures: LookSettings['textures'] = 'source'
  let filmTextures: LookSettings['textures'] | undefined
  async function bake() {
    const current = ++revision
    let { lightField, bakedMeshes: maps } = physical
    if (!maps && lightField?.lightmaps && scene) maps = await studio!.regionLightmaps(lightField, scene.meshes)
    if (current !== revision) return
    film.bakedMeshes = maps
    version++
  }
  function materialsFor(mode: LookSettings['textures'] | undefined) {
    const result = { ...physical.materials }
    if (mode === 'palette')
      for (const [name, texture] of Object.entries(physical.palette ?? {})) result[name] = { ...result[name], texture }
    return result
  }
  const pictures = (mode: LookSettings['textures']) =>
    mode === 'palette' ? { ...retro.textures, ...retro.palette } : (retro.textures ?? {})
  async function update(changes: Changes) {
    if (changes.retro) {
      if ('lightmap' in changes.retro || 'bakedMeshes' in changes.retro) version++
      Object.assign(retro, changes.retro)
      Object.assign(grid, changes.retro)
      if (changes.retro.sun) gridSun = changes.retro.sun
      if ('textures' in changes.retro || 'palette' in changes.retro) grid.textures = pictures(textures)
    }
    const next = changes.physical
    if (!next) return
    const toggleWater = 'water' in next && !!next.water !== !!physical.water
    const { film: grade, ...settings } = next
    const previous = physical.film
    Object.assign(physical, next)
    if (grade && previous) physical.film = { ...previous, ...grade }
    Object.assign(film, settings)
    if (next.sun) defaultSun = next.sun
    if (grade) Object.assign((film.film ??= {}), grade)
    if ('materials' in next || 'palette' in next) {
      film.materials = materialsFor(filmTextures)
      version++
    }
    if ('lightField' in next || 'bakedMeshes' in next) return bake()
    if (toggleWater || 'lightmap' in next || 'bindProbes' in next) version++
  }
  function register(open: Open) {
    if (open.filter && !filters.length) filters.push(open.filter)
    sources.push(...open.stages.sources)
    if ('retro' in open) {
      screen = open.stages
      grid = { ...screen.retroDefaults }
      void update({ retro: open.retro })
    } else {
      studio = open.stages
      void update({ physical: open.physical })
    }
  }
  const filmSun = (frame: FrameLook3D) => physical.sun ?? directedSun(frame.air.sun)
  function configure(frame: FrameLook3D) {
    if (currentFrame !== frame) stagedSceneSun = undefined
    currentFrame = frame
    lighting = frame.look.lighting === 'physical' ? 'physical' : 'retro'
    Object.assign(film, { passes: frame.look.passes, resolutionScale: frame.passes.resolutionScale })
    if (lighting === 'retro') {
      Object.assign(grid, screen!.gridSettings(retro, frame))
      gridSun = grid.sun
      if (stagedSceneSun) grid.sun = screen!.retroSun(stagedSceneSun, grid.atmosphere.lightKey ?? '')
      if (textures !== frame.look.textures) {
        textures = frame.look.textures
        grid.textures = pictures(textures)
      }
      return
    }
    Object.assign(film, surfaceSettings(frame.look), { sun: filmSun(frame) })
    defaultSun = film.sun
    if (stagedSceneSun) film.sun = stagedSceneSun
    film.film = { ...physical.film, ...studio!.filmFromLook(frame) }
    if (filmTextures !== frame.look.textures) {
      filmTextures = frame.look.textures
      film.materials = materialsFor(filmTextures)
      version++
    }
  }
  function graph(
    owner: Owner,
    appearance: LookSettings,
    passes: PassSettings,
    orthographic = false,
    figures = { mesh, splat },
    secondary?: () => FrameLook3D,
    selected = true,
  ) {
    const features = lookFeatures(appearance, passes, owner.gpu)
    figures = figureStyle(figures, appearance)
    const sceneSun = () => (secondary && !secondary().named ? stagedSceneSun : undefined)
    let view = grid
    let effects = film
    if (features.shading === 'physical') {
      if (secondary) {
        effects = Object.create(film, {
          sun: { get: () => sceneSun() ?? filmSun(secondary()) },
          film: { get: () => ({ ...physical.film, ...studio!.filmFromLook(secondary()) }) },
        })
        if (!selected)
          Object.assign(effects, {
            ...surfaceSettings(appearance),
            materials: materialsFor(appearance.textures),
          })
      } else assets ??= studio!.physicalAssets(owner, passes, film, scene)
    } else if (secondary && !selected) {
      const maps = pictures(appearance.textures)
      view = { ...screen!.retroDefaults, ...retro, ...screen!.gridSettings(retro, secondary()), textures: maps }
    }
    if (secondary && features.shading !== 'physical')
      view = screen!.viewGrid(view, secondary, () => {
        const sun = sceneSun()
        return sun
          ? screen!.retroSun(sun, secondary().air.lightKey ?? '')
          : screen!.gridSettings(retro, secondary()).sun
      })
    const nodes = entry.build(owner, features, {
      stages: features.shading === 'physical' ? studio! : screen!,
      appearance,
      passes,
      scene: features.shading === 'physical' ? scene : gridScene,
      figures,
      retro:
        view && (appearance.outline || figures.mesh !== mesh || figures.splat !== splat)
          ? Object.assign(Object.create(view), { figures, outline: appearance.outline })
          : view,
      physical: effects,
      assets: secondary ? undefined : assets,
      orthographic,
      secondary: !!secondary,
      current: secondary ?? (() => currentFrame),
    })
    lightVolumes(owner, nodes)
    return nodes
  }
  const timed = () => lighting === 'physical' || currentFrame?.passes.post === 'film'
  const timing = frameTiming(film, physical, timed)
  const state: Runtime = {
    ...timing,
    begin() {
      timing.begin()
      if (lighting === 'physical' && physical.film) Object.assign((film.film ??= {}), physical.film)
    },
    figures: { mesh, splat },
    nodes: graph,
    get settings() {
      return grid
    },
    sources,
    filters,
    configure,
    register,
    update,
    get lighting() {
      return currentFrame?.look.lighting ?? lighting
    },
    get lampFrame() {
      return lamps[lighting]
    },
    secondaryNodes(owner, current, orthographic, selected, figures) {
      const { passes, look } = current()
      return graph(owner, look, passes, orthographic, figures, current, selected)
    },
    environment: (lightField) =>
      update({ ...(screen && { retro: { lightField } }), ...(studio && { physical: { lightField } }) }),
    async prepare(current, read, manifest) {
      if (entry.alternate && (!studio || !screen)) {
        const lightField = retro.lightField ?? physical.lightField
        register(await entry.alternate())
        if (lightField) await state.environment?.(lightField)
        state.single = true
      }
      if (manifest && filters.length) {
        palette ??= stockPalette(manifest)
        if (palette) filters[1] = await palette
      }
      const shared = screen && studio && !state.single
      scene = await stockSceneFiles(current, read, shared ? undefined : retro.textures)
      gridScene = shared ? overrideStockMaps(scene, current, retro.textures) : scene
      await bake()
    },
    releaseScene() {
      assets?.cache.destroy()
      assets = undefined
    },
    splatLod: () => (lighting === 'retro' ? grid : film).splatLod,
    revision() {
      if (lighting === 'physical') return version
      const limit = currentFrame?.passes.localShadows ?? 0
      return version * (limit + 1) + shadowCount(grid.staged ?? grid.pointLights, limit)
    },
    prepareLights(place) {
      const points = lighting === 'retro' ? retro.pointLights : physical.points
      lamps[lighting].owned = points?.length ?? 0
      if (!points) return
      const next = points.map(place)
      placed[lighting] = next
      if (lighting === 'retro') grid.pointLights = next
      else film.points = next
    },
    stageLights(lights, cards) {
      const sun = lights.find((light) => light.type === 'sun')
      stagedSceneSun = directedSun(sun)
      const limit = currentFrame?.passes.lights
      if (lighting === 'retro') {
        grid.sun = sun ? screen!.retroSun(sun, grid.atmosphere.lightKey ?? '') : gridSun
        grid.shadows = (currentFrame?.passes.shadowCascades ?? 1) > 0 && (sun ?? grid.sun)?.shadow !== false
        grid.staged = lamps.retro.select(
          lights,
          cards,
          placed.retro ?? retro.pointLights,
          limit ?? 32,
          grid.time?.(),
          grid.lessMotion,
        )
        return
      }
      if (stagedSceneSun) film.sun = stagedSceneSun
      else if (defaultSun) film.sun = defaultSun
      else delete film.sun
      const { time, lessMotion } = film.film ?? {}
      const next = lamps.physical.select(lights, cards, placed.physical ?? physical.points, limit, time, lessMotion)
      const count = next.filter((item) => item.shadow).length
      if (count !== stageShadows) version++
      stageShadows = count
      film.points = next
      film.areas = lights.filter((light) => light.type === 'area')
    },
    contacts(pools) {
      const owned = (lighting === 'retro' ? retro : physical).contactPools
      const settings = lighting === 'retro' ? grid : film
      settings.contactPools = owned?.length ? [...owned, ...pools] : pools
    },
  }
  register(entry)
  return state
}
