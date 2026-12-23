import { webgl2Backend3D } from '../../packages/3d/src/features/backend-webgl2/context.ts'
import { webgpuBackend3D } from '../../packages/3d/src/features/backend-webgpu/device.ts'
import { nativePool3D } from '../../packages/3d/src/features/bone-rows/pool.ts'
import { animatedMesh3D, meshSurface3D } from '../../packages/3d/src/features/mesh-surface/mesh.ts'
import { animatedCloud3D, splatSurface3D } from '../../packages/3d/src/features/splat-surface/splat.ts'
import { cardProgram3D } from '../../packages/3d/src/features/built-scene/card.ts'
import { plainScene3D } from '../../packages/3d/src/features/built-scene/plain.ts'
import { program3D } from '../../packages/3d/src/features/look/look.ts'
import { plainLook3D } from '../../packages/3d/src/features/plain-look/plain.ts'
import { automataLook3D } from '../../packages/3d/src/features/automata-look/automata.ts'
import { glScreen3D, gpuScreen3D } from '../../packages/vintage-3d/src/features/hybrid-screen/screen.ts'
import { glDraw3D, gpuDraw3D } from '../../packages/vintage-3d/src/features/scene-shaders/draw.ts'
import { scene3D, uniforms3D } from '../../packages/vintage-3d/src/features/scene-shaders/scene.ts'
import { mesh3D } from '../../packages/vintage-3d/src/features/figure-shaders/mesh.ts'
import { splat3D } from '../../packages/vintage-3d/src/features/figure-splats/splats.ts'
import { decal3D } from '../../packages/vintage-3d/src/features/decals/decal.ts'
import { rain3D } from '../../packages/vintage-3d/src/features/rain/rain.ts'
import { caster3D } from '../../packages/vintage-3d/src/features/sun-shadow/pass.ts'
import { resources3D, white3D } from '../../packages/modern-3d/src/features/frame-targets/resources.ts'
import { sceneCommands3D } from '../../packages/modern-3d/src/features/pbr-surface/scene.ts'
import { figures3D } from '../../packages/modern-3d/src/features/skinned-splats/splats.ts'
import { glDraw3D as modernGL, gpuDraw3D as modernGPU } from '../../packages/modern-3d/src/features/pbr-surface/draw.ts'
import { glScreen3D as modernScreen } from '../../packages/modern-3d/src/features/pbr-shaders-low/program.ts'
import { screenPasses3D } from '../../packages/modern-3d/src/features/render-graph/screen.ts'
import { renderGraph3D } from '../../packages/modern-3d/src/features/render-graph/graph.ts'
import { modernTiers3D } from '../../packages/modern-3d/src/features/tier-table/table.ts'
import { depthWGSL } from '../../packages/modern-3d/src/features/pbr-shaders/present.ts'
import { post3D } from '../../packages/modern-3d/src/features/temporal-aa/post.ts'
import type { ModernSettings3D } from '../../packages/modern-3d/src/features/material-settings/settings.ts'
import type { GraphicsBackend3D } from '../../packages/3d/src/features/backend/index.ts'

// Only the compiler methods supplied by the caller have a real graphics context.
// Buffers, textures, command encoders and passes never reach the driver.
export function stub<Value extends object>(overrides: object = {}): Value {
  const placeholder: object = new Proxy(overrides, {
    get: (target, key) => Reflect.get(target, key) ?? (() => placeholder),
  })
  return placeholder as Value
}

const eye = { x: 0, y: 0, z: 0 }
const projection = new Float32Array(16)
const account = () => {}
const empty = new Float32Array()
const mesh = {
  positions: empty,
  normals: empty,
  tangents: empty,
  uv: empty,
  lightmapUV: empty,
  sky: new Uint8Array(),
  bentNormals: new Int8Array(),
  owner: 1,
}
const settings: ModernSettings3D = {
  water: { bounds: [0, 0, 1, 1], height: 0 },
  splatLod: { nearPixels: 2, farPixels: 1, farStride: 1, nearScale: 1 },
}

export function programs(gl: WebGL2RenderingContext, device: GPUDevice) {
  const context = stub<GPUCanvasContext>()
  const native = { kind: 'webgpu', device, context } as const
  const webgl = webgl2Backend3D(gl, nativePool3D({ kind: 'webgl2', gl }, account))
  const gpu = webgpuBackend3D(context, device, nativePool3D(native, account), account)
  gpu.resize(16, 16)
  // Each backend already creates the write and depth packing programs.
  for (const backend of [webgl, gpu]) {
    for (const source of [cardProgram3D, plainScene3D, program3D(plainLook3D), program3D(automataLook3D)])
      backend.createProgram(source)
    for (const source of [
      meshSurface3D(backend).program,
      splatSurface3D(backend).program,
      animatedMesh3D,
      animatedCloud3D,
    ]) {
      backend.createProgram(source)
      if (backend === webgl) backend.createProgram(source.faded!)
      else {
        // The faded module runs with two different target layouts, depth first and then blend.
        const draws = [{ geometry: { vertices: empty }, uniforms: empty }]
        gpu.drawFaded([{ program: source, draws, weight: 0.5 }])
      }
    }
  }

  const resources = resources3D(stub<GraphicsBackend3D>({ native: () => native }))
  const pass = stub<GPURenderPassEncoder>()
  glScreen3D(gl, resources)
  gpuScreen3D(device, resources)
  const vintageGL = glDraw3D(gl, resources)
  const vintageGPU = gpuDraw3D(device, resources)
  const casters = [scene3D, mesh3D, splat3D]
  for (const shader of [...casters, ...casters.map(caster3D), decal3D, rain3D(projection, eye, 0).shader]) {
    const command = { shader, vertices: empty, data: uniforms3D(), blend: false }
    vintageGL.draw(command)
    vintageGPU.draw(pass, command)
  }

  const frame = { projection, solid: { program: animatedCloud3D, background: [], draws: [] }, faded: [] }
  const figure = figures3D(settings)
  const figures = [animatedMesh3D, animatedCloud3D].map((program) =>
    figure({ geometry: { program, vertices: empty }, uniforms: new Float32Array(40) }, frame, 16, 16),
  )
  const commands = (low: boolean) => [...sceneCommands3D([mesh], settings, white3D, low), ...figures]
  modernScreen(gl, resources)
  const low = modernGL(gl, resources, settings)
  const draws = commands(true)
  low.shadows(draws, eye)
  draws.forEach(low.draw)

  for (const tier of Object.keys(modernTiers3D) as (keyof typeof modernTiers3D)[]) {
    const film = stub<GPUBuffer>()
    const encoder = stub<GPUCommandEncoder>()
    const renderer = modernGPU(device, resources, film, modernTiers3D[tier].hdr, tier, settings)
    const batch = commands(tier === 'low')
    renderer.shadows(encoder, batch, eye)
    for (const command of batch) renderer.draw(pass, command)
    const screen = screenPasses3D(device, film)
    const texture = (format: GPUTextureFormat) => stub<GPUTexture>({ format, width: 16, height: 16 })
    const depth = texture('depth24plus')
    const output = texture('rgba8unorm')
    const images = renderGraph3D(tier).formats.map(texture)
    const post = post3D(device, resources, tier, screen, images, depth, renderer.waterLight)
    post.finish(encoder)
    post.present(encoder, output)
    screen(encoder, 'read-depth', output, { image: depth }, depthWGSL)
  }
}
