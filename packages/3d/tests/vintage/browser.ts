import { recordPageExtensions } from '../../../../tests/lib/three-extensions.ts'
import { fixtureStage } from '../lib/stage.ts'
import { vintageLook3D, type VintageControls3D } from '../../src/vintage.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import { setMotion, createSimulationHost, newState, type Game, type Manifest } from '@automataframework/core'
import {
  camera3D,
  light3D,
  drawFigure3D,
  lookSettings3D,
  atmospherePresets3D,
  readBuiltScene3D,
  readLightField3D,
  type FrameTargets3D,
  type Targets3D,
} from '@automataframework/3d'
import { spawnFigure3D, stepFigures3D, pose3D } from '@automataframework/3d/scene'
import { automataBase3D } from '../../../base-3d/src/index.ts'
import { type ClothBinding3D } from '../../src/vintage.ts'
import { shop3D, slab3D } from './hall.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const bytes = async (path: string) => new Uint8Array(await (await fetch(path)).arrayBuffer())
const encode = (values: Uint16Array | Float32Array) => new Uint8Array(values.buffer).toBase64()
async function setup(
  mode: 'mesh' | 'splat',
  variant: 'normal' | 'pane' | 'night' | 'gradient' | 'sign' | 'day' | 'dusk' | 'unlit',
) {
  recordPageExtensions()
  const lightField = readLightField3D(await bytes('light.bin'))
  const built = readBuiltScene3D(await bytes('shell.glb'), { light: lightField })
  const courtyard = variant === 'day' || variant === 'dusk' || variant === 'unlit'
  const dusk = variant === 'dusk' || variant === 'unlit'
  const meshes = [...built.meshes, ...shop3D(variant === 'pane', variant === 'gradient')]
  const textures: Record<string, typeof print> = {}
  if (variant === 'sign') {
    const signed = readBuiltScene3D(await bytes('shell.glb'), { anatomy: await bytes('anatomy.glb') })
    meshes.push(...signed.meshes.slice(built.meshes.length))
    const ink = new Uint8Array(32 * 16 * 4)
    for (let y = 2; y < 14; y++) for (let x = 2; x < 30; x++) ink.set([255, 208, 15, 255], 4 * (32 * y + x))
    textures.waymark = { width: 32, height: 16, bytes: ink, wrapS: 33071 }
  }
  if (courtyard) {
    // Open the west side so the low sun reaches the floor.
    for (const mesh of built.meshes)
      if (mesh.positions.every((value, i) => i % 3 !== 0 || Math.abs(value) < 0.001))
        meshes.splice(meshes.indexOf(mesh), 1)
    meshes.push(
      slab3D(-0.12, 0, 0, 0.12, 0.8, 6, 'brick', 113),
      slab3D(1.74, 0, 1.33, 0.36, 2.6, 0.36, 'stone', 110),
      slab3D(1.65, 0, 1.24, 0.54, 0.18, 0.54, 'slate', 111),
      slab3D(1.7, 0.18, 1.29, 0.44, 0.12, 0.44, 'stone', 112),
    )
  }
  const scene = { meshes }
  const feet = [at(3.4, 0, 1.32), at(4.6, 0, 1.88)]
  const pools = feet.map((position3D) => ({ position3D, radius: 0.55, strength: 0.56 }))
  if (courtyard) pools.push({ position3D: at(1.92, 0, 1.51), radius: 0.78, strength: 0.7 })
  const print = { width: 1024, height: 8, bytes: new Uint8Array(1024 * 8 * 4), wrapS: 33071 }
  for (let i = 0; i < 8192; i++) {
    const red = 48 + Math.floor((i % 1024) / 8)
    print.bytes.set([red, i % 2 ? 230 : 30, 100, 255], i * 4)
  }
  const bindings = new Map<object, ClothBinding3D>()
  let pipeline!: VintageControls3D
  let targets!: FrameTargets3D
  const look = vintageLook3D({
    ready(value) {
      pipeline = value
    },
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
    textures: { print, ...textures },
    contactPools: pools,
    ...(courtyard && {
      sun: {
        sunKey: dusk ? 'dusk' : 'day',
        direction3D: at(-1, 0.74, 0.49),
        colour: [1, 0.9, 0.72] as const,
        strength: dusk ? 0.14 : 1.06,
        shadowRadius: 5,
      },
    }),
    pointLights:
      variant === 'dusk'
        ? [
            { position3D: at(4, 1.76, 0.73), colour: [1, 0.5, 0.18], radius: 2.05, strength: 0.48 },
            // Warm front fill keeps both faces readable against the backlit doorway.
            { position3D: at(3.94, 1.82, 2.78), colour: [1, 0.8, 0.54], radius: 2.95, strength: 0.86 },
            ...[1.91, 6.09].map((x) => ({
              position3D: at(x, 1.1, 0.84),
              colour: [1, 0.48, 0.16] as const,
              radius: 2,
              strength: 0.52,
            })),
          ]
        : [],
  })
  const counts: number[] = [],
    order: string[] = [],
    errors: string[] = []
  const released: number[] = []
  const build = look.nodes
  look.nodes = (owner, settings, passes) => {
    if (!counts.length) counts.push(owner.bytes().textures)
    const device = Reflect.get(owner.renderer.backend, 'device') as GPUDevice | undefined
    device?.addEventListener('uncapturederror', (event) => errors.push(event.error.message))
    const nodes = build(owner, settings, passes)
    const first = nodes[0]!
    const destroy = first.destroy
    first.destroy = () => {
      destroy?.()
      released.push(owner.bytes().buffers)
    }
    return nodes
  }
  let solid: Promise<Targets3D> | undefined
  const own = createSimulationHost()
  const open = fixtureStage(
    {
      ...(!location.search && {
        look: lookSettings3D('vintage', {
          atmosphere: dusk ? 'vintage-dusk' : variant === 'night' ? 'vintage-night' : 'vintage-day',
        }),
      }),
      looks: [look],
      appearance: {
        looks: new Map(),
        atmospheres: new Map(
          Object.entries(atmospherePresets3D).map(([id, air]) => [
            id,
            courtyard ? { ...air, ambientStrength: dusk ? 0.78 : 0.62 } : air,
          ]),
        ),
      },
      scene,
      hooks: {
        postSolid(active) {
          targets = active
          if (variant === 'pane' || variant === 'normal') solid ??= targets.read()
          order.push('solid')
        },
        beforePresent() {
          order.push('present')
        },
      },
    },
    own,
  )
  const manifest: Manifest = {
    format: 1,
    id: 'hall',
    name: 'Hall',
    size: [640, 360],
    languages: ['en'],
    start: 'play',
    look3D: location.search ? 'plain' : 'vintage',
    assets: automataBase3D.map((item) => item.asset),
    content: automataBase3D.map((item) => item.content),
  }
  const stage = await open({
    parent: document.body,
    manifest,
    pixelArt: false,
    read: async (path) => {
      const response = await fetch(path)
      if (path.endsWith('.json')) return new Blob([JSON.stringify({ ...(await response.json()), surface: mode })])
      return response.blob()
    },
  })
  const backend = {
    name: stage.rendererName(),
    gpuBytes: stage.gpuBytes3D,
    native: () =>
      stage.rendererName() === 'webgl2'
        ? { kind: 'webgl2' as const, gl: stage.canvas.getContext('webgl2')! }
        : { kind: 'webgpu' as const },
  }
  let showFigures = true
  const game: Game<number> = {
    init(_, world) {
      for (const [index, { id }] of automataBase3D.entries()) spawnFigure3D(world, id, { position3D: feet[index]! })
      stepFigures3D(world)
      return 0
    },
    update: (state) => state,
    draw({ world }) {
      camera3D(fixtureRenderer(own), {
        position3D: courtyard ? at(3.92, 1.91, 4.68) : at(4.23, 1.26, 4.37),
        target3D: courtyard ? at(4, 0.81, 1.52) : at(4, 0.86, 1.6),
        near: 0.2,
        far: 20,
      })
      light3D(fixtureRenderer(own), { ambient: 0.5, sunDirection3D: at(-0.55, 0.72, 0.8) })
      if (!showFigures) return
      const poses = [...world.query(pose3D)]
      for (const [index, { id }] of automataBase3D.entries()) {
        drawFigure3D(fixtureRenderer(own), id, poses[index]!.get(pose3D)!, { owner: 60001 + index })
      }
    },
  }
  const state = newState(game, { players: 1, seed: 7 }, own)
  stage.limitPixelRatio(1)
  function draw(width: number, height: number) {
    stage.fit(width, height)
    if (counts.length === 1) counts.push(backend.gpuBytes())
    stage.draw(game, state)
    counts.push(backend.gpuBytes())
    return variant === 'normal' || courtyard ? stage.canvas.toDataURL() : ''
  }
  return {
    stage,
    setMotion: (less: boolean) => setMotion(less ? 1 : 0, own),
    released,
    plainVertices: meshes.reduce((sum, mesh) => sum + mesh.positions.length / 3, 0),
    draw,
    pipeline: { ...pipeline, targets: () => targets },
    backend: backend!,
    counts,
    order,
    errors,
    bindings,
    pools,
    game,
    state,
    hide() {
      showFigures = false
    },
    solid: () => solid,
  }
}
async function render(...args: Parameters<typeof setup>) {
  const [, variant] = args
  const { stage, draw, pipeline, backend, counts, order, errors, bindings, pools, game, state, hide, solid } =
    await setup(...args)
  const native = draw(640, 360)
  const { colour, owner, depth, width, height } = await stage.readTargets3D()
  const beforeGlass = await solid()
  const display = draw(1280, 720)
  let castPixels = 0,
    contactPixels = 0
  if (variant === 'day') {
    hide()
    stage.draw(game, state)
    const bare = await stage.readTargets3D()
    pools.length = 0
    stage.draw(game, state)
    const clear = await stage.readTargets3D()
    owner.forEach((id, i) => {
      if (id !== bare.owner[i] || id === 0 || Math.floor(i / 640) < 210) return
      if (bare.colour[i * 4]! > colour[i * 4]! + 8) castPixels++
      if (clear.colour[i * 4]! > bare.colour[i * 4]! + 8 && i % 640 > 160) contactPixels++
    })
  }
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
    castPixels,
    contactPixels,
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
export type Studio = Awaited<ReturnType<typeof setup>>
Object.assign(window, { renderVintage: render, setupVintage: setup })
export type Render = typeof render
