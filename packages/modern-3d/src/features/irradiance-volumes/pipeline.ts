import { frameClock3D } from '../gpu-timing/time.ts'
import { directionalEnergy3D } from '../material-settings/energy.ts'
import { dynamicResolution3D } from '../dynamic-resolution/scale.ts'
import type { ModernTier3D } from '../render-graph/graph.ts'
import type { FramePipeline3D, FrameTargets3D } from '@automataframework/3d'
import { modernTier3D } from '../tier-table/table.ts'
import { renderGraph3D } from '../render-graph/graph.ts'
import { resources3D } from '../frame-targets/resources.ts'
import { modernMaterial3D, type ModernSettings3D } from '../material-settings/settings.ts'
import { sceneWGSL } from '../pbr-shaders/high.ts'
import { sceneVertex, sceneFragment } from '../pbr-shaders-low/low.ts'
import { sceneLayout3D, packScene3D, poseHistory3D, uniforms3D, type Command3D } from '../pbr-surface/vertices.ts'
import { figures3D } from '../skinned-splats/splats.ts'
import { neutral3D } from '../lightmaps/atlas.ts'
import { glPipeline3D } from '../lightmaps/gl.ts'
import { gpuPipeline3D } from '../lightmaps/gpu.ts'
import { irradianceVolume3D, probeBinding3D } from './field.ts'
const shader = { layout: sceneLayout3D, vertex: sceneVertex, fragment: sceneFragment, wgsl: sceneWGSL }
export function modernPhase1aPipeline3D(options: Partial<ModernSettings3D> = {}) {
  const settings = { splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 }, ...options }
  let history = poseHistory3D()
  let resources: ReturnType<typeof resources3D>, targets: typeof resources
  let renderer: ReturnType<typeof glPipeline3D> | ReturnType<typeof gpuPipeline3D>
  let surface: ReturnType<typeof renderer.resize>, frameTargets: FrameTargets3D
  let meshes: Command3D[], figure: ReturnType<typeof figures3D>, previous: Float32Array | undefined
  let colour: FrameTargets3D['colour'], bytes: () => number
  let resolution: ReturnType<typeof dynamicResolution3D>,
    scale = 1
  let configure: (tier: ModernTier3D) => void, active: ModernTier3D
  let clock: ReturnType<typeof frameClock3D>,
    fallen = false
  let across = 1,
    down = 1
  function frameTime(milliseconds: number) {
    const next = resolution(milliseconds)
    if (next.vintage) {
      if (!fallen) options.fallback?.()
      fallen = true
      return next
    }
    if (next.scale !== scale || next.tier !== active) {
      scale = next.scale
      if (next.tier !== active) {
        resources.close()
        configure(next.tier)
      }
      pipeline.resize(across, down)
    }
    return next
  }
  const pipeline: FramePipeline3D & { bytes(): number; frameTime: typeof frameTime } = {
    name: 'modern',
    frameTime,
    bytes: () => bytes(),
    open(backend, scene, quality) {
      resources = resources3D(backend)
      targets = resources3D(backend)
      bytes = backend.gpuBytes
      const native = backend.native()
      fallen = false
      const cpu = native.kind === 'webgl2' || !native.device.features.has('timestamp-query')
      const initial = modernTier3D(quality, native.kind === 'webgpu')
      resolution = dynamicResolution3D(initial, { ...options, webgpu: native.kind === 'webgpu' })
      scale = 1
      configure = (tier) => {
        clock = frameClock3D(cpu, options, frameTime)
        active = tier
        colour = tier === 'low' ? 'rgba8unorm' : 'rgba16float'
        renderer =
          native.kind === 'webgl2'
            ? glPipeline3D(native.gl, resources)
            : gpuPipeline3D(
                backend,
                native.device,
                native.context,
                resources,
                renderGraph3D(tier, { readDepth: true }),
                clock.report,
              )
        if (options.lightField) settings.lightField = irradianceVolume3D(options.lightField, tier === 'low' ? 4 : 9)
        settings.bindProbes = options.bindProbes ?? probeBinding3D(settings.lightField)
        figure = figures3D(settings)
        history = poseHistory3D()
        previous = undefined
      }
      configure(initial)
      meshes =
        scene?.meshes.map((mesh) => {
          const material = modernMaterial3D(mesh, settings)
          const data = uniforms3D()
          data.set(directionalEnergy3D(material.roughness), 40)
          data.set([...material.albedo, material.metallic], 16)
          data.set([material.roughness, material.normalStrength, material.emissive, material.baked ? 0 : 1], 20)
          return {
            shader,
            vertices: packScene3D(mesh),
            data,
            image: material.texture,
            atlas: material.baked ?? settings.lightmap ?? neutral3D,
            normal: material.normal,
            blend: false,
          }
        }) ?? []
    },
    resize(width, height) {
      across = width
      down = height
      const { canvas } = renderer
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      width = Math.max(1, Math.round(width * scale))
      height = Math.max(1, Math.round(height * scale))
      targets.close()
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
      const currentClock = clock
      currentClock.begin()
      const { width, height } = frameTargets
      const remember = history()
      const submit = surface.begin()
      const { x, y, z } = shot.position3D
      function draw(command: Command3D) {
        command.data.set(frame.projection)
        command.data.set([x, y, z], 36)
        command.data.set(previous ?? frame.projection, 864)
        if (command.figure && colour === 'rgba16float') remember(command.data)
        submit(command)
      }
      for (const mesh of meshes) draw(mesh)
      for (const batch of frame.solid.draws) draw(figure(batch, frame, width, height))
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
    close() {
      targets?.close()
      resources?.close()
    },
  }
  return pipeline
}
