import { plainScene3D } from '../built-scene/plain.ts'
import type { Batch3D, Program3D } from '../backend/backend.ts'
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

// One built-scene program per backend, shared by looks and quality tiers.
const scenePrograms = new WeakMap<GraphicsBackend3D, Program3D>()

export function framePipeline3D(look: Look3D): FramePipeline3D {
  // The backend caches programs by source identity until the stage releases it.
  const source = program3D(look)
  let present: typeof source
  let backend: GraphicsBackend3D
  let targets: FrameTargets3D
  const built: Batch3D[] = []
  let opacity: BuiltScene3D['opacity']
  return {
    name: look.name,
    grid: look.grid,
    open(graphics, scene) {
      backend = graphics
      present = backend.createProgram(source)
      opacity = scene?.opacity
      if (!scene?.meshes.length) return
      let program = scenePrograms.get(backend)
      if (!program) {
        program = backend.createProgram(plainScene3D)
        scenePrograms.set(backend, program)
      }
      for (const { positions, normals, owner, material, lightmapRegion } of scene.meshes) {
        const vertices = new Float32Array((positions.length / 3) * 11)
        for (let i = 0; i < positions.length / 3; i++) {
          vertices.set(positions.subarray(i * 3, i * 3 + 3), i * 11)
          vertices.set(normals.subarray(i * 3, i * 3 + 3), i * 11 + 3)
        }
        const uniforms = new Float32Array(40)
        uniforms.set(
          material === 'wood' ? [0.75, 0.55, 0.38] : material === 'iron' ? [0.48, 0.55, 0.61] : [0.88, 0.85, 0.79],
          16,
        )
        uniforms[23] = Number(!!lightmapRegion)
        uniforms[35] = owner
        const geometry = backend.createGeometry({ program, vertices, live: {} })
        backend.account(vertices.byteLength)
        built.push({ geometry, uniforms })
      }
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
      for (const { uniforms } of built) {
        uniforms.set(frame.projection)
        uniforms.set([position3D.x, position3D.y, position3D.z], 20)
        uniforms[19] = opacity?.(uniforms[35]!) ?? 1
      }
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
    close() {
      for (const { geometry } of built) {
        geometry.live?.release?.()
        backend.account(-geometry.vertices.byteLength)
      }
      built.length = 0
      opacity = undefined
    },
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
