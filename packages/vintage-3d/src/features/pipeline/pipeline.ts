import type { FramePipeline3D, FrameTargets3D } from '@automataframework/3d'
import { nativeGrid3D, vintageDefaults3D, type VintageSettings3D } from '../settings/settings.ts'
import { resources3D, sceneLayout3D } from '../geometry/resources.ts'
import { lighting3D } from '../sun-shadow/sun.ts'
import type { Command3D } from '../scene-shaders/scene.ts'
import { passes3D, prepareSurface3D } from '../transparency/order.ts'
import { gridOffset3D } from '../palette/palette.ts'
import { screenData3D } from '../hybrid-screen/screen.ts'
import { glPipeline3D } from './gl.ts'
import { gpuPipeline3D } from './gpu.ts'

export function vintageCorePipeline3D(options: Partial<VintageSettings3D> = {}): FramePipeline3D {
  return pipeline3D({ ...vintageDefaults3D, ...options })
}
export function pipeline3D(
  settings: VintageSettings3D,
  counts?: { triangles: number; drawCalls: number },
): FramePipeline3D {
  let resources: ReturnType<typeof resources3D>, targets: typeof resources
  let renderer: ReturnType<typeof glPipeline3D> | ReturnType<typeof gpuPipeline3D>
  let surface: ReturnType<typeof renderer.resize>
  let passes: ReturnType<typeof passes3D>, frameTargets: FrameTargets3D
  let palette = false
  const pipeline: FramePipeline3D = {
    name: 'vintage',
    open(backend, scene) {
      resources = resources3D(backend)
      targets = resources3D(backend)
      const native = backend.native()
      renderer =
        native.kind === 'webgl2'
          ? glPipeline3D(native.gl, resources)
          : gpuPipeline3D(backend, native.device, native.context, resources)
      const meshes = scene?.meshes.map(prepareSurface3D) ?? []
      for (const mesh of meshes) renderer.upload(mesh.vertices, sceneLayout3D)
      passes = passes3D(meshes, settings)
    },
    resize(across, down) {
      palette = settings.palette !== 'off'
      const { width, height } = nativeGrid3D(across, down, palette)
      if (renderer.canvas.width !== across) renderer.canvas.width = across
      if (renderer.canvas.height !== down) renderer.canvas.height = down
      targets.close()
      surface = renderer.resize(width, height, targets)
      frameTargets = {
        width,
        height,
        colour: 'rgba8unorm',
        depth: 'depth24plus',
        owner: 'r16uint',
        read: surface.read,
        drawFaded() {},
      }
    },
    draw(frame, shot, hooks) {
      if (palette !== (settings.palette !== 'off')) pipeline.resize(renderer.canvas.width, renderer.canvas.height)
      const time = settings.time?.() ?? 0
      const lights = lighting3D(settings, shot.target3D, time)
      const solid: Command3D[] = []
      const pass = passes(frame, shot, frameTargets.width, frameTargets.height, (command) => solid.push(command))
      resources.bones().begin()
      renderer.shadow(lights, solid)
      const submit = surface.begin(
        screenData3D(settings, time, gridOffset3D(frame.projection, frameTargets.width, frameTargets.height)),
      )
      if (counts) counts.triangles = counts.drawCalls = 0
      const draw = (command: Command3D) => {
        if (counts) {
          const { vertices, shader } = command
          const { layout } = shader
          const count = vertices.length / layout.widths.reduce((sum, width) => sum + width, 0)
          counts.triangles += layout.instances ? count * 2 : count / 3
          counts.drawCalls++
        }
        submit(command)
      }
      for (const command of solid) draw(command)
      frameTargets.drawFaded = pass.drawFaded
      hooks.postSolid(frameTargets, frame)
      pass.finish(draw)
      surface.finish()
      hooks.beforePresent(frameTargets)
      surface.present()
    },
    targets: () => frameTargets,
    close() {
      targets?.close()
      resources?.close()
    },
  }
  return pipeline
}
