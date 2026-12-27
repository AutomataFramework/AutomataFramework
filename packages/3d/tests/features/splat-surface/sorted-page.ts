import { createSimulationHost, newState, type Game } from '@automataframework/core'
import { camera, clear3D, drawFigure, registerFigure, plainLook } from '../../../src/index.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { fixtureStage } from '../../lib/stage.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { cloud, rig, origin, pose } from '../figure-live/parts.ts'

function pair(count: number) {
  const positions = new Float32Array(count * 3)
  positions[2] = 0.03
  positions[5] = -0.03
  const colors = new Uint8Array(count * 3)
  colors[0] = colors[5] = 255
  const weights = new Float32Array(count * 4)
  const rotations = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    weights[4 * i] = rotations[4 * i + 3] = 1
    if (i > 1) positions[3 * i] = i % 2 ? 50 : -50
  }
  return {
    ...cloud,
    positions,
    colors,
    rotations,
    weights,
    joints: new Uint16Array(4 * count),
    opacity: new Float32Array(count).fill(0.5),
    scales: new Float32Array(count * 3).fill(0.4),
  }
}

function countWrites() {
  const bytes: number[] = []
  const queue = Reflect.get(globalThis, 'GPUQueue')?.prototype
  const prototype = navigator.gpu && queue ? queue : WebGL2RenderingContext.prototype
  const key = prototype === queue ? 'writeBuffer' : 'bufferSubData'
  const write = Reflect.get(prototype, key) as (...args: unknown[]) => unknown
  Reflect.set(prototype, key, function (this: unknown, ...args: unknown[]) {
    const data = args[2]
    if (data instanceof Uint32Array || data instanceof ArrayBuffer) bytes.push(data.byteLength)
    return Reflect.apply(write, this, args)
  })
  return bytes
}

export async function exercise() {
  const writes = countWrites()
  const own = createSimulationHost()
  const stage = await fixtureStage(
    { looks: [plainLook()] },
    own,
  )({
    parent: document.body,
    pixelArt: false,
    manifest: { ...manifest, look3D: 'plain' },
    read: async () => {
      throw Error('Unexpected asset')
    },
  })
  stage.limitPixelRatio(1)
  stage.fit(96, 96)
  stage.quality(2)
  const shot = { position3D: { ...origin, z: 3 }, target3D: { ...origin } }
  let id = 'walk'
  const root = rig.joints[0]!
  const joints = [root, { ...root, parent: 0, name: 'left' }, { ...root, parent: 0, name: 'right' }]
  const skeleton = { root: pose.matrices, matrices: joints.flatMap(() => pose.matrices) }
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw() {
      const renderer = fixtureRenderer(own)
      clear3D(renderer, '#000000')
      camera(renderer, shot)
      drawFigure(renderer, id, skeleton, { owner: 42, shading: 'unlit' })
    },
  }
  const state = newState(game, { players: 1, seed: 1 }, own)
  function draw() {
    stage.draw(game, state)
    return stage.trace3D()[0]!.splatSorts!
  }
  const before = stage.gpuBytes3D()
  const feet = pair(2)
  feet.joints[0] = 1
  feet.joints[4] = 2
  registerFigure(own, id, feet, { joints })
  const registered = stage.gpuBytes3D() - before
  let walk = 0
  let stride: Uint8Array | undefined
  for (let frame = 0; frame < 120; frame++) {
    const swing = Math.sin((frame * Math.PI) / 15)
    for (const leg of [1, 2]) {
      const step = leg === 1 ? swing : -swing
      skeleton.matrices[16 * leg + 12] = 0.25 * step
      skeleton.matrices[16 * leg + 13] = 0.12 * Math.max(0, step)
    }
    walk += draw()
    // oxlint-disable-next-line no-await-in-loop -- capture the feet apart before the walk continues.
    if (frame === 7) stride = (await stage.readTargets3D()).colour.slice()
  }
  skeleton.matrices = joints.flatMap(() => pose.matrices)
  draw()
  const still = await stage.readTargets3D()
  const moved = stride?.some((value, i) => value !== still.colour[i])
  const gpu = stage.gpuBytes3D()
  let stable = true
  for (let frame = 0; frame < 60; frame++) {
    const sorts = draw()
    // oxlint-disable-next-line no-await-in-loop -- compare each frame before submitting the next.
    const { colour } = await stage.readTargets3D()
    if (sorts || stage.gpuBytes3D() !== gpu || colour.some((value, i) => value !== still.colour[i])) stable = false
  }
  const turns = [1, 3].map((angle) => {
    shot.target3D.x = 3 * Math.tan((angle * Math.PI) / 180)
    return draw()
  })
  shot.target3D.x = 0
  const sides = []
  for (let i = 0; i < 12; i++) {
    const angle = ((i + 0.5) * Math.PI) / 6
    shot.position3D.x = 3 * Math.sin(angle)
    shot.position3D.z = 3 * Math.cos(angle)
    draw()
    // oxlint-disable-next-line no-await-in-loop -- read each angle before moving.
    const { colour, width, height, owner, depth } = await stage.readTargets3D()
    const pixel = Math.floor(height / 2) * width + Math.floor(width / 2)
    sides.push({ red: colour[pixel * 4], blue: colour[pixel * 4 + 2], owner: owner[pixel], depth: depth[pixel] })
  }
  Object.assign(shot.position3D, { x: 0, z: 3 })
  id = 'large'
  registerFigure(own, id, pair(16384), { joints })
  draw()
  writes.length = 0
  shot.position3D.z = 3.1
  const resort = draw()
  const { splatOrderBytes: upload, passes } = stage.trace3D()[0]!
  const largeWrites = writes.filter((size) => size >= 65536)
  async function fallback() {
    const sorts = draw()
    const { owner, width, height } = await stage.readTargets3D()
    const cell = []
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) cell.push(owner[(Math.floor(height / 2) + y) * width + Math.floor(width / 2) + x])
    return {
      sorts,
      passes: stage.trace3D()[0]!.passes,
      cell: cell.filter((value) => value === 42).length,
      pixels: owner.filter((value) => value === 42).length,
      lowered: stage.lowered().map((entry) => entry.pass),
    }
  }
  id = 'walk'
  stage.quality(1)
  const low = await fallback()
  stage.quality(2)
  id = 'over'
  registerFigure(own, id, pair(16385), { joints })
  const over = await fallback()
  const backend = stage.rendererName3D()
  stage.release()
  return { registered, backend, walk, moved, stable, turns, sides, resort, passes, upload, largeWrites, low, over }
}
