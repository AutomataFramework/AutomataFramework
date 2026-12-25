import type { FramePipeline3D } from '../../stage/pipeline.ts'
import { frameClock3D } from '../tiers/time.ts'
import { dynamicResolution3D, resolutionFeedback3D } from '../tiers/scale.ts'
import type { ModernTier3D } from '../frame/graph.ts'
import type { BuiltScene3D, FrameTargets3D } from '../../index.ts'
import { modernTier3D } from '../tiers/table.ts'
import { renderGraph3D } from '../frame/graph.ts'
import { resources3D } from '../frame/resources.ts'
import type { ModernSettings3D } from '../materials/settings.ts'
import { poseHistory3D } from '../pbr/history.ts'
import { cameraFrame3D } from '../post/frame.ts'
import { sceneCommands3D, updatePond3D } from '../surface/scene.ts'
import type { Command3D } from '../pbr/vertices.ts'
import { figures3D } from '../figures/splats.ts'
import { neutral3D } from './atlas.ts'
import { glPipeline3D } from './gl.ts'
import { gpuPipeline3D } from './gpu.ts'
import { irradianceVolume3D, probeBinding3D } from './field.ts'
export function pipeline3D(options: Partial<ModernSettings3D>) {
  let dirty = false
  let scene: BuiltScene3D | null
  const settings = { splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 }, ...options }
  let camera: ReturnType<typeof cameraFrame3D>
  let history = poseHistory3D()
  let resources: ReturnType<typeof resources3D>, targets: typeof resources
  let renderer: ReturnType<typeof glPipeline3D> | ReturnType<typeof gpuPipeline3D>
  let surface: ReturnType<typeof renderer.resize>, frameTargets: FrameTargets3D
  let meshes: Command3D[], figure: ReturnType<typeof figures3D>, previous: Float32Array | undefined
  let colour: FrameTargets3D['colour'], bytes: () => number
  let scale = 1
  let configure: (tier: ModernTier3D) => void, active: ModernTier3D
  let clock: ReturnType<typeof frameClock3D>
  let lastScale: typeof settings.resolutionScale
  let across = 1,
    down = 1
  const { frameTime, reset } = resolutionFeedback3D(settings, (tier, factor) => {
    scale = factor
    if (tier !== active) {
      resources.close()
      configure(tier)
    }
    pipeline.resize(across, down)
  })
  const pipeline: FramePipeline3D & { bytes(): number; frameTime: typeof frameTime } = {
    name: 'modern',
    activeQuality: () => active,
    frameTime,
    bytes: () => bytes(),
    open(backend, built, quality) {
      scene = built
      resources = resources3D(backend)
      targets = resources3D(backend)
      bytes = backend.gpuBytes
      const native = backend.native()
      const cpu = native.kind === 'webgl2' || !native.device.features.has('timestamp-query')
      const initial = modernTier3D(quality, native.kind === 'webgpu')
      reset(
        initial,
        dynamicResolution3D(initial, {
          ...options,
          get passes() {
            return settings.passes
          },
          webgpu: native.kind === 'webgpu',
        }),
      )
      scale = 1
      configure = (tier) => {
        dirty = false
        clock = frameClock3D(cpu, options, frameTime)
        active = tier
        colour = tier === 'low' ? 'rgba8unorm' : 'rgba16float'
        renderer =
          native.kind === 'webgl2'
            ? glPipeline3D(native.gl, resources, settings)
            : gpuPipeline3D(
                backend,
                native.device,
                native.context,
                resources,
                renderGraph3D(tier, { readDepth: true }),
                settings,
                clock.report,
              )
        if (options.lightField) settings.lightField = irradianceVolume3D(options.lightField, tier === 'low' ? 4 : 9)
        else delete settings.lightField
        settings.bindProbes = options.bindProbes ?? probeBinding3D(settings.lightField)
        figure = figures3D(settings)
        meshes = sceneCommands3D(scene?.meshes ?? [], settings, neutral3D, tier === 'low')
        pipeline.shutdown!()
      }
      configure(initial)
    },
    resize(width, height) {
      lastScale = settings.resolutionScale
      across = width
      down = height
      const { canvas } = renderer
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      const factor = settings.gridLines
        ? settings.gridLines / Math.min(width, height)
        : typeof settings.resolutionScale === 'number'
          ? settings.resolutionScale
          : scale
      width = Math.max(1, Math.round(width * factor))
      height = Math.max(1, Math.round(height * factor))
      targets.close()
      camera = cameraFrame3D(settings, colour === 'rgba16float', width, height)
      surface = renderer.resize(width, height, targets)
      frameTargets = {
        width,
        height,
        colour,
        depth: 'depth24plus',
        owner: 'r16uint',
        read: surface.read,
        drawFaded() {},
      }
    },
    draw(frame, shot, hooks) {
      if (dirty) {
        resources.close()
        configure(active)
        pipeline.resize(across, down)
      } else if (lastScale !== settings.resolutionScale) pipeline.resize(across, down)
      const currentClock = clock
      currentClock.begin()
      const { width, height } = frameTargets
      resources.bones().begin()
      const remember = history()
      scene?.meshes.forEach(({ owner }, i) => (meshes[i]!.data[39] = scene?.opacity?.(owner) ?? 1))
      const solid = [...meshes, ...frame.solid.draws.map((batch) => figure(batch, frame, width, height))]
      const casters = solid.filter((command) => !command.atlas || (!command.decal && !command.data[22]))
      const { projection, data } = camera(frame.projection, shot.position3D)
      const submit = surface.begin(casters, shot.position3D, data)
      function draw(command: Command3D) {
        command.data.set(projection)
        if (command.atlas && command.data[24]) updatePond3D(command.data, data)
        command.data.set([shot.position3D.x, shot.position3D.y, shot.position3D.z], 36)
        command.data.set(previous ?? frame.projection, 96)
        if (command.rows && colour === 'rgba16float') command.prior = remember(command.data, command.rows)
        submit(command)
      }
      for (const command of solid) draw(command)
      frameTargets.drawFaded = (objects) => {
        for (const object of objects)
          for (const batch of object.draws) draw(figure(batch, frame, width, height, object.weight))
      }
      hooks.postSolid(frameTargets, frame)
      surface.finish()
      hooks.beforePresent(frameTargets)
      surface.present()
      previous = frame.projection.slice()
      currentClock.end()
    },
    targets: () => frameTargets,
    shutdown() {
      history = poseHistory3D()
      previous = undefined
    },
    close() {
      targets?.close()
      resources?.close()
    },
  }
  return { pipeline, settings, rebuild: () => (dirty = true) }
}
