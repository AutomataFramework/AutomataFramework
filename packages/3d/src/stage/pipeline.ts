import { adaptLook3D, type Appearance3D, type FrameLook3D } from './adapter.ts'
export type { FrameLook3D } from './adapter.ts'
import type { QualityLevel, Vector3D } from '@automataframework/core'
import { plainMeshes3D } from '../surfaces/plain.ts'
import type { GraphicsBackend3D } from '../gpu/index.ts'
import type { BuiltScene3D, DrawList3D, FrameTargets3D, QualityTier3D, Shot3D } from '../draw/list.ts'
import type { FrameHooks3D } from './listener.ts'
import { chooseLook3D, program3D, type Look3D } from '../look/look.ts'
import {
  lookSettings3D,
  lookPresets3D,
  type LookSettings3D,
  type LookPreset3D,
  type LookChanges3D,
} from '../look/appearance-settings.ts'
export type PlaceLamp3D = <Lamp extends { position3D: Vector3D }>(lamp: Lamp) => Lamp
export type FramePipeline3D = {
  prepareLights?(place: PlaceLamp3D): void
  environment?(light: import('../light/field.ts').LightField3D): void | Promise<void>
  contacts?(pools: readonly import('../draw/commands.ts').ContactPool3D[]): void
  activeQuality?(): QualityLevel
  lighting?: LookSettings3D['lighting']
  configure?(settings: FrameLook3D): void
  name: string
  grid?: Look3D['grid']
  suppressShake?(): boolean
  prepare?(scene: BuiltScene3D | null): Promise<void>
  open(backend: GraphicsBackend3D, scene: BuiltScene3D | null, quality: QualityTier3D): void
  draw(frame: DrawList3D, shot: Shot3D, hooks: FrameHooks3D): void
  targets(): FrameTargets3D
  resize(width: number, height: number): void
  /** Forgets the frames of the run that ended. What is loaded stays. */
  shutdown?(): void
  close(): void
}

export function shaderPipeline3D(look: Look3D): FramePipeline3D {
  // The backend caches programs by source identity until the stage releases it.
  const source = program3D(look)
  let present: typeof source
  let backend: GraphicsBackend3D
  let targets: FrameTargets3D
  const meshes = plainMeshes3D()
  return {
    name: look.name,
    ...(look.name === 'plain' && { lighting: 'plain' as const }),
    grid: look.grid,
    open(graphics, scene) {
      backend = graphics
      present = backend.createProgram(source)
      meshes.open(backend, scene)
    },
    resize(width, height) {
      backend.resize(width, height)
      targets = {
        width,
        height,
        colour: 'rgba8unorm',
        depth: 'depth24plus',
        owner: 'r16uint',
        read: backend.readTargets,
        drawFaded: backend.drawFaded,
      }
    },
    targets: () => targets,
    draw(frame, { near = 0.1, far = 400, position3D }, hooks) {
      const built = meshes.draw(frame.projection, position3D)
      function viewport({ draws, program }: Pick<DrawList3D['solid'], 'draws' | 'program'>) {
        for (const { geometry, uniforms } of draws) {
          if ((geometry.program ?? program).pass !== 'splat') continue
          uniforms[30] = 1.5 / targets.width
          uniforms[31] = 1.5 / targets.height
        }
      }
      viewport(frame.solid)
      frame.faded.forEach(viewport)
      backend.drawSurfaces(built.length ? { ...frame.solid, draws: [...built, ...frame.solid.draws] } : frame.solid)
      hooks.postSolid(targets, frame)
      hooks.beforePresent(targets)
      const { width, height } = targets
      const uniforms = { width, height, near, far }
      const values = look.uniforms?.(uniforms)
      if (values && values.length > 64) throw new RangeError('A 3D look can supply at most 64 floats.')
      backend.drawLook(present, { ...uniforms, values })
    },
    close: meshes.close,
  }
}

export function selectPipeline3D(
  looks: readonly (Look3D | FramePipeline3D)[],
  initial: string | LookSettings3D | undefined,
  files?: Appearance3D,
) {
  const shaders = looks.filter((look) => 'wgsl' in look)
  const pipelines = new Map<string, FramePipeline3D>()
  function choose(name = 'automata') {
    const cached = pipelines.get(name)
    if (cached) return cached
    const look = looks.find((entry) => entry.name === name)
    const pipeline = look && 'draw' in look ? look : shaderPipeline3D(chooseLook3D(name, shaders))
    pipelines.set(name, pipeline)
    return pipeline
  }
  let next: FramePipeline3D
  let settings = lookSettings3D('vintage')
  let level: QualityLevel = 'medium'
  let lessMotion = false
  let weather: { id: string; strength: number } | undefined
  let configured = false
  function configure() {
    if (configured) next.configure?.(adaptLook3D(settings, level, lessMotion, files, weather))
  }
  function apply(value: LookSettings3D) {
    const adapter = looks.find((entry) => 'lighting' in entry && entry.lighting === value.lighting)
    const selected = adapter ?? looks[0]!
    const pipeline = 'draw' in selected ? selected : choose(selected.name)
    const change = value.atmosphere !== settings.atmosphere ? undefined : weather
    pipeline.configure?.(adaptLook3D(value, level, lessMotion, files, change))
    next = pipeline
    weather = change
    settings = value
    configured = true
  }
  function setLook3D(change: string | LookChanges3D) {
    if (typeof change === 'string') select(change)
    else apply(lookSettings3D(settings, change))
  }
  function select(name: string) {
    const file = files?.looks.get(name)
    if (file) apply(lookSettings3D(file))
    else if (Object.hasOwn(lookPresets3D, name))
      apply(
        lookSettings3D(
          name as LookPreset3D,
          configured ? { textures: settings.textures, textureFilter: settings.textureFilter } : {},
        ),
      )
    else {
      next = choose(name)
      configured = false
    }
  }
  if (typeof initial === 'object') apply(lookSettings3D(initial))
  else select(initial ?? 'automata')
  let current: FramePipeline3D | undefined
  let tier: QualityTier3D | undefined
  return {
    current: () => next.name,
    setWeather(id: string, strength: number) {
      if (strength >= 1) {
        setLook3D({ atmosphere: id })
        weather = undefined
      } else weather = strength > 0 ? { id, strength } : undefined
      configure()
    },
    frame(quality: QualityLevel, motion: boolean) {
      if (level === quality && lessMotion === motion) return
      level = quality
      lessMotion = motion
      configure()
    },
    pixelRatio: (quality: QualityLevel) => (configured ? settings.passes[quality].pixelRatio : undefined),
    look: select,
    setLook3D,
    look3D: () => settings,
    pending: (quality: QualityTier3D) => current !== next || tier !== quality,
    activate(backend: GraphicsBackend3D, scene: BuiltScene3D | null, quality: QualityTier3D) {
      current?.close()
      current = undefined
      try {
        next.open(backend, scene, quality)
      } catch (error) {
        next.close()
        throw error
      }
      tier = quality
      current = next
      return current
    },
    close() {
      current?.close()
      current = undefined
    },
  }
}
