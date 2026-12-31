import { lantern } from '../../src/light/lamps.ts'
import { recordPageExtensions } from '../../../../tests/lib/three-extensions.ts'
import { fixtureStage } from '../lib/stage.ts'
import { createLook, vintage, type LookControls } from '../../src/look.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import {
  setMotion,
  createEngine,
  createSimulationHost,
  newState,
  type Game,
  type Manifest,
} from '@automataframework/core'
import {
  camera,
  light,
  drawFigure,
  lookSettings,
  atmospherePresets,
  readBuiltScene,
  readLightField,
  type FrameTargets,
  type Targets,
} from '@automataframework/3d'
import { spawnFigure, stepFigures, pose } from '@automataframework/3d/scene'
import { automataBase } from '../../../base-figures/src/index.ts'
import { draws } from '../../src/figure-draw/submit.ts'
import { bindCloth } from '../../src/figure-draw/cloth/binding.ts'
import { addFigureDeformer, beginDeformation } from '../../src/figure-draw/deform/deformers.ts'
import { shop3D, slab3D } from './hall.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const bytes = async (path: string) => new Uint8Array(await (await fetch(path)).arrayBuffer())
const encode = (values: Uint16Array | Float32Array) => new Uint8Array(values.buffer).toBase64()
async function setup(
  mode: 'mesh' | 'splat',
  variant: 'normal' | 'pane' | 'night' | 'gradient' | 'sign' | 'day' | 'dusk' | 'unlit',
) {
  recordPageExtensions()
  const lightField = readLightField(await bytes('light.bin'))
  const built = readBuiltScene(await bytes('shell.glb'), { light: lightField })
  const courtyard = variant === 'day' || variant === 'dusk' || variant === 'unlit'
  const dusk = variant === 'dusk' || variant === 'unlit'
  const meshes = [...built.meshes, ...shop3D(variant === 'pane', variant === 'gradient')]
  const textures: Record<string, typeof print> = {}
  if (variant === 'sign') {
    const signed = readBuiltScene(await bytes('shell.glb'), { anatomy: await bytes('anatomy.glb') })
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
  let pipeline!: LookControls
  let targets!: FrameTargets
  const look = createLook(vintage, {
    ready(value) {
      pipeline = value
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
    lamps:
      variant === 'dusk'
        ? [
            lantern(at(4, 1.76, 0.73), 'none', 480, 2.05, [1, 0.5, 0.18]),
            // Warm front fill keeps both faces readable against the backlit doorway.
            lantern(at(3.94, 1.82, 2.78), 'none', 860, 2.95, [1, 0.8, 0.54]),
            ...[1.91, 6.09].map((x) => lantern(at(x, 1.1, 0.84), 'none', 520, 2, [1, 0.48, 0.16])),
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
  let solid: Promise<Targets> | undefined
  const own = createSimulationHost()
  const open = fixtureStage(
    {
      ...(!location.search && {
        look: lookSettings('vintage', {
          atmosphere: dusk ? 'vintage-dusk' : variant === 'night' ? 'vintage-night' : 'vintage-day',
        }),
      }),
      looks: [look],
      appearance: {
        looks: new Map(),
        atmospheres: new Map(
          Object.entries(atmospherePresets).map(([id, air]) => [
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
    assets: automataBase.map((item) => item.asset),
    content: automataBase.map((item) => item.content),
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
  const engine = createEngine()
  let shift = 0
  if (variant === 'normal') {
    const id = automataBase[0].id
    const { parts, order: joints, rig } = draws(own).get(id)!
    for (const geometry of parts) {
      const attributes = new Float32Array((geometry.vertices.length / (mode === 'mesh' ? 11 : 16)) * 8)
      for (let i = 4; i < attributes.length; i += 8) attributes[i] = 1
      bindCloth(geometry, { attributes, particles: [], order: joints, rig: rig! })
    }
    addFigureDeformer(engine, {
      id: 'shift',
      stage: 'beforeSkin',
      order: 0,
      update({ figure, offsets }) {
        if (figure === id) offsets[0] = shift
      },
    })
  }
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
      for (const [index, { id }] of automataBase.entries()) spawnFigure(world, id, { position3D: feet[index]! })
      stepFigures(world)
      return 0
    },
    update: (state) => state,
    draw({ world }) {
      camera(fixtureRenderer(own), {
        position3D: courtyard ? at(3.92, 1.91, 4.68) : at(4.23, 1.26, 4.37),
        target3D: courtyard ? at(4, 0.81, 1.52) : at(4, 0.86, 1.6),
        near: 0.2,
        far: 20,
      })
      light(fixtureRenderer(own), { ambient: 0.5, sunDirection3D: at(-0.55, 0.72, 0.8) })
      if (!showFigures) return
      beginDeformation(engine, fixtureRenderer(own), 0)
      const poses = [...world.query(pose)]
      for (const [index, { id }] of automataBase.entries()) {
        drawFigure(fixtureRenderer(own), id, poses[index]!.get(pose)!, { owner: 60001 + index })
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
    shiftFigure() {
      shift = 0.35
    },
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
  const { stage, draw, pipeline, backend, counts, order, errors, shiftFigure, pools, game, state, hide, solid } =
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
    shiftFigure()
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
