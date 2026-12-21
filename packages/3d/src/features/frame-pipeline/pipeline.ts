import type { GraphicsBackend3D } from '../backend/index.ts'
import type { BuiltScene3D, DrawList3D, FrameTargets3D, QualityTier3D, Shot3D } from '../draw-list/list.ts'
import type { FrameHooks3D } from '../frame-hooks/listener.ts'
import { chooseLook3D, program3D, type Look3D } from '../look/look.ts'

export type FramePipeline3D = {
  name: string
  grid?: Look3D['grid']
  suppressShake?(): boolean
  prepare?(scene: BuiltScene3D | null): Promise<void>
  open(backend: GraphicsBackend3D, scene: BuiltScene3D | null, quality: QualityTier3D): void
  draw(frame: DrawList3D, shot: Shot3D, hooks: FrameHooks3D): void
  targets(): FrameTargets3D
  resize(width: number, height: number): void
  close(): void
}

export function framePipeline3D(look: Look3D): FramePipeline3D {
  // The backend caches programs by source identity until the stage releases it.
  const source = program3D(look)
  let present: typeof source
  let backend: GraphicsBackend3D
  let targets: FrameTargets3D
  return {
    name: look.name,
    grid: look.grid,
    open(graphics) {
      backend = graphics
      present = backend.createProgram(source)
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
    draw(frame, { near = 0.1, far = 400 }, hooks) {
      backend.drawSurfaces(frame.solid)
      hooks.postSolid(targets, frame)
      hooks.beforePresent(targets)
      const { width, height } = targets
      const uniforms = { width, height, near, far }
      const values = look.uniforms?.(uniforms)
      if (values && values.length > 64) throw new RangeError('A 3D look can supply at most 64 floats.')
      backend.drawLook(present, { ...uniforms, values })
    },
    close() {},
  }
}

export function pipelineSwitch3D(looks: readonly (Look3D | FramePipeline3D)[], initial: string | undefined) {
  const shaders = looks.filter((look) => 'wgsl' in look)
  const pipelines = new Map<string, FramePipeline3D>()
  function choose(name = 'automata') {
    const cached = pipelines.get(name)
    if (cached) return cached
    const look = looks.find((entry) => entry.name === name)
    const pipeline = look && 'draw' in look ? look : framePipeline3D(chooseLook3D(name, shaders))
    pipelines.set(name, pipeline)
    return pipeline
  }
  let next = choose(initial)
  let current: FramePipeline3D | undefined
  let tier: QualityTier3D | undefined
  return {
    look(name: string) {
      next = choose(name)
    },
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
