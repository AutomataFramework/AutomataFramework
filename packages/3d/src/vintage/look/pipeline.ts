import type { FramePipeline3D } from '../../stage/pipeline.ts'
import { rain3D } from '../scene/rain.ts'
import { environment3D } from '../settings/grid.ts'
import type { FrameTargets3D } from '../../index.ts'
import { nativeGrid3D, vintageDefaults3D, type VintageSettings3D } from '../settings/settings.ts'
import { resources3D, sceneLayout3D } from '../materials/resources.ts'
import { environmentFlag, lighting3D } from '../light/sun.ts'
import { countDraw3D, type Command3D } from '../scene/scene.ts'
import { passes3D, prepareSurface3D } from '../figures/order.ts'
import { screenData3D, gridOffset3D } from '../screen/screen.ts'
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
  let prepareEnvironment: ReturnType<typeof environment3D>
  let renderer: ReturnType<typeof glPipeline3D> | ReturnType<typeof gpuPipeline3D>
  let surface: ReturnType<typeof renderer.resize>
  let passes: ReturnType<typeof passes3D>, frameTargets: FrameTargets3D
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
      prepareEnvironment = environment3D(scene?.meshes ?? [], settings)
      const meshes = scene?.meshes.map(prepareSurface3D) ?? []
      for (const mesh of meshes) renderer.upload(mesh.vertices, sceneLayout3D)
      passes = passes3D(meshes, settings)
    },
    resize(across, down) {
      const { width, height } = nativeGrid3D(across, down, settings.gridLines)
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
      const time = settings.time?.() ?? 0
      const lights = lighting3D(settings, shot.target3D, time)
      const environment = prepareEnvironment()
      lights[environmentFlag] = Number(!!environment)
      const solid: Command3D[] = []
      const pass = passes(frame, shot, frameTargets.width, frameTargets.height, (command) => solid.push(command))
      resources.bones().begin()
      renderer.shadow(lights, solid)
      const submit = surface.begin(
        screenData3D(settings, time, gridOffset3D(frame.projection, frameTargets.width, frameTargets.height)),
      )
      if (counts) counts.triangles = counts.drawCalls = 0
      const draw = (command: Command3D) => {
        if (counts) countDraw3D(counts, command)
        command.environment = environment
        submit(command)
      }
      for (const command of solid) draw(command)
      if (settings.atmosphere.rain > 0) draw(rain3D(frame.projection, shot.position3D, settings.lessMotion ? 0 : time))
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
