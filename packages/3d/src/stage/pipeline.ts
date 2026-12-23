import type { Vector3D } from '@automataframework/core'
import { plainMeshes3D } from '../surfaces/plain.ts'
import type { GraphicsBackend3D } from '../gpu/index.ts'
import type { BuiltScene3D, DrawList3D, FrameTargets3D, QualityTier3D, Shot3D } from '../draw/list.ts'
import type { FrameHooks3D } from './listener.ts'
import { chooseLook3D, program3D, type Look3D } from '../look/look.ts'
import {
  lookSettings3D,
  lookPresets3D,
  sharedLook3D,
  type LookSettings3D,
  type LookPreset3D,
  type LookChanges3D,
} from '../look/appearance-settings.ts'
export type PlaceLamp3D = <Lamp extends { position3D: Vector3D }>(lamp: Lamp) => Lamp
export type FramePipeline3D = {
  prepareLights?(place: PlaceLamp3D): void
  environment?(light: import('../light/field.ts').LightField3D): void | Promise<void>
  contacts?(pools: readonly import('../draw/commands.ts').ContactPool3D[]): void
  lighting?: LookSettings3D['lighting']
  configure?(settings: LookSettings3D): void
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
  function apply(value: LookSettings3D) {
    const { lighting } = value
    const adapter = looks.find((entry): entry is FramePipeline3D => 'lighting' in entry && entry.lighting === lighting)
    if (!adapter) {
      const name = lighting === 'physical' ? 'modernLook3D' : 'vintageLook3D'
      throw Error(
        `The look asks for "${lighting}" lighting, but the game did not hand in ${name}. Pass it to module3D({ looks: [...] }).`,
      )
    }
    adapter.configure?.(value)
    next = adapter
    settings = value
  }
  function setLook3D(change: LookPreset3D | LookChanges3D) {
    apply(
      typeof change === 'string' ? lookSettings3D(change, sharedLook3D(settings)) : lookSettings3D(settings, change),
    )
  }
  function select(name: string) {
    if (Object.hasOwn(lookPresets3D, name)) setLook3D(name as LookPreset3D)
    else next = choose(name)
  }
  if (typeof initial === 'object') apply(lookSettings3D(initial))
  else if (initial && Object.hasOwn(lookPresets3D, initial)) apply(lookSettings3D(initial as LookPreset3D))
  else next = choose(initial)
  let current: FramePipeline3D | undefined
  let tier: QualityTier3D | undefined
  return {
    current: () => next.name,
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
