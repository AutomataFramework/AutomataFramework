import { createContext, provide, newState, type Game, type Manifest } from '@automataframework/core'
import {
  camera3D,
  light3D,
  drawFigure3D,
  drawCapsule3D,
  openStage3D,
  readBuiltScene3D,
  readLightField3D,
  type GraphicsBackend3D,
  type FramePipeline3D,
  type Targets3D,
} from '@automataframework/3d'
import { spawnFigure3D, stepFigures3D, pose3D } from '@automataframework/3d/scene'
import { automataBase3D } from '../../base-3d/src/index.ts'
import { vintageCorePipeline3D, type ClothBinding3D } from '../src/index.ts'
import { shop3D } from './hall.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const bytes = async (path: string) => new Uint8Array(await (await fetch(path)).arrayBuffer())
const encode = (values: Uint16Array | Float32Array) => new Uint8Array(values.buffer).toBase64()
async function render(mode: 'mesh' | 'splat', variant: 'normal' | 'pane' | 'night' | 'gradient') {
  WebGL2RenderingContext.prototype.getExtension = () => {
    throw Error('Unexpected extension')
  }
  const lightField = readLightField3D(await bytes('light.bin'))
  const built = readBuiltScene3D(await bytes('shell.glb'), { light: lightField })
  const scene = { meshes: [...built.meshes, ...shop3D(variant === 'pane', variant === 'gradient')] }
  const print = { width: 1024, height: 8, bytes: new Uint8Array(1024 * 8 * 4), wrapS: 33071 }
  for (let i = 0; i < 8192; i++) {
    const red = 48 + Math.floor((i % 1024) / 8)
    print.bytes.set([red, i % 2 ? 230 : 30, 100, 255], i * 4)
  }
  const bindings = new Map<object, ClothBinding3D>()
  const pipeline = vintageCorePipeline3D({
    cloth(batch) {
      if (variant !== 'normal' || batch.uniforms[35] !== 60001) return
      const { geometry } = batch
      if (!bindings.has(geometry)) {
        const attributes = new Float32Array((geometry.vertices.length / (mode === 'mesh' ? 11 : 16)) * 8)
        for (let i = 4; i < attributes.length; i += 8) attributes[i] = 1
        bindings.set(geometry, { attributes, offsets: new Float32Array(4) })
      }
      return bindings.get(geometry)
    },
    lightField,
    textures: { print },
    atmosphere: variant === 'night' ? 'night' : 'day',
  })
  let backend: GraphicsBackend3D
  const counts: number[] = [],
    order: string[] = [],
    errors: string[] = []
  const look: FramePipeline3D = {
    ...pipeline,
    open(graphics, world, tier) {
      backend = graphics
      const native = backend.native()
      if (native.kind === 'webgpu')
        native.device.addEventListener('uncapturederror', (event) => errors.push(event.error.message))
      counts.push(graphics.gpuBytes())
      pipeline.open(graphics, world, tier)
      counts.push(graphics.gpuBytes())
    },
  }
  let solid: Promise<Targets3D> | undefined
  const open = openStage3D({
    looks: [look],
    scene,
    hooks: {
      postSolid(targets) {
        if (variant === 'pane' || variant === 'normal') solid ??= targets.read()
        order.push('solid')
      },
      beforePresent() {
        order.push('present')
      },
    },
  })
  const manifest: Manifest = {
    format: 1,
    id: 'hall',
    name: 'Hall',
    size: [640, 360],
    languages: ['en'],
    start: 'play',
    look3D: 'vintage',
    assets: automataBase3D.map((item) => item.asset),
    content: automataBase3D.map((item) => item.content),
  }
  const own = createContext()
  const stage = await provide(own, () =>
    open({
      parent: document.body,
      manifest,
      pixelArt: false,
      read: async (path) => {
        const response = await fetch(path)
        if (path.endsWith('.json')) return new Blob([JSON.stringify({ ...(await response.json()), surface: mode })])
        return response.blob()
      },
    }),
  )
  counts.push(backend!.gpuBytes())
  const game: Game<number> = {
    init(_, world) {
      for (const [index, { id }] of automataBase3D.entries())
        spawnFigure3D(world, id, { position3D: at(index ? 4.6 : 3.4, 0, index ? 1.88 : 1.32) })
      stepFigures3D(world)
      return 0
    },
    update: (state) => state,
    draw({ world }) {
      camera3D({ position3D: at(4.23, 1.26, 4.37), target3D: at(4, 0.86, 1.6), near: 0.2, far: 20 })
      light3D({ ambient: 0.5, sunDirection3D: at(-0.55, 0.72, 0.8) })
      const poses = [...world.query(pose3D)]
      for (const [index, { id }] of automataBase3D.entries()) {
        drawCapsule3D({
          position3D: at(index ? 4.6 : 3.4, 0.005, index ? 1.88 : 1.32),
          scale3D: at(0.64, 0.005, 0.4),
          color: '#4b4140',
          owner: 99,
        })
        drawFigure3D(id, poses[index]!.get(pose3D)!, { owner: 60001 + index })
      }
    },
  }
  const state = provide(own, () => newState(game, { players: 1, seed: 7 }))
  stage.limitPixelRatio(1)
  function draw(width: number, height: number) {
    stage.fit(width, height)
    stage.draw(game, state)
    return variant === 'normal' ? stage.canvas.toDataURL() : ''
  }
  const native = draw(640, 360)
  const { colour, owner, depth, width, height } = await stage.readTargets3D()
  const beforeGlass = await solid
  const display = draw(1280, 720)
  let shifted = 0
  if (variant === 'normal') {
    for (const binding of bindings.values()) binding.offsets[0] = 0.35
    stage.draw(game, state)
    const moved = await stage.readTargets3D()
    shifted = moved.owner.filter((id, index) => id === 60001 && owner[index] !== id).length
    if (moved.width !== 640 || moved.height !== 360) throw Error('Unexpected resize')
  }
  const targets = pipeline.targets()
  const format = [targets.colour, targets.depth, targets.owner]
  const handle = backend!.native()
  if (handle.kind === 'webgl2' && handle.gl.getError()) throw Error('WebGL error')
  const stats = [60001, 60002, 105, 106, 100].map((id) => {
    let count = 0
    const sums = [0, 0, 0]
    owner.forEach((value, index) => {
      if (value !== id) return
      count++
      for (let c = 0; c < 3; c++) sums[c] = sums[c]! + colour[index * 4 + c]!
    })
    return { id, count, rgb: sums.map((sum) => Math.round(sum / count)) }
  })
  const orderCopy = [...order]
  const result = {
    width,
    height,
    format,
    stats,
    order: orderCopy,
    errors,
    kind: handle.kind,
    shifted,
    exposedWindow:
      beforeGlass && owner.some((id, index) => id === 105 && colour[index * 4] === beforeGlass.colour[index * 4]),
    beforeGlass: beforeGlass?.colour[4 * (140 * 640 + 246)],
    counts,
    native,
    display,
    colour: colour.toBase64(),
    owner: encode(owner),
    depth: encode(depth),
  }
  stage.release()
  counts.push(backend!.gpuBytes())
  return result
}
Object.assign(window, { renderVintage: render })
export type Render = typeof render
