import { createSimulationHost, newState, type Game } from '@automataframework/core'
import { camera, clear3D, drawFigure, registerFigure, plainLook } from '../../../src/index.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { fixtureStage } from '../../lib/stage.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { cloud, rig, origin, pose } from '../figure-live/parts.ts'
export { levelBytes } from './level-fixture.ts'

function panel() {
  const count = 16 * 16
  const positions = new Float32Array(count * 3)
  const scales = new Float32Array(count * 3)
  const weights = new Float32Array(count * 4)
  const rotations = new Float32Array(count * 4)
  for (let point = 0; point < count; point++) {
    positions.set([((point % 16) - 7.5) / 8, (Math.floor(point / 16) - 7.5) / 8, 0], 3 * point)
    scales.set([0.36, 0.36, 0.03], 3 * point)
    weights[4 * point] = rotations[4 * point + 3] = 1
  }
  return {
    ...cloud,
    positions,
    scales,
    weights,
    rotations,
    joints: new Uint16Array(count * 4),
    colors: new Uint8Array(count * 3).fill(255),
    opacity: new Float32Array(count).fill(1),
  }
}

export async function pullBack() {
  let id = 'panel'
  const own = createSimulationHost()
  const counts: number[][] = []
  const look = plainLook('plain', (frame) => {
    if (id === 'panel') counts.push(frame.draws.solid.draws.map((draw) => draw.geometry.vertices.length / 16))
  })
  let inspection: number[] = []
  const closeUp = plainLook('inspection', (frame) => {
    inspection = frame.draws.solid.draws.map((draw) => draw.geometry.vertices.length / 16)
  })
  const stage = await fixtureStage(
    { looks: [look, closeUp] },
    own,
  )({
    parent: document.body,
    pixelArt: false,
    manifest: { ...manifest, size: [192, 192], look3D: 'plain' },
    read: async () => {
      throw Error('Unexpected asset')
    },
  })
  try {
    stage.limitPixelRatio(1)
    stage.fit(192, 192)
    stage.quality(2)
    const shot = { position3D: { ...origin, z: 3 }, target3D: origin }
    const game: Game<number> = {
      init: () => 0,
      update: (state) => state,
      draw() {
        const renderer = fixtureRenderer(own)
        clear3D(renderer, '#000000')
        camera(renderer, shot)
        drawFigure(renderer, id, pose, { owner: 42, shading: 'unlit' })
      },
    }
    const state = newState(game, { players: 1, seed: 1 }, own)
    registerFigure(own, 'panel', panel(), rig)
    let previous: Uint8Array | undefined
    let worst = 0,
      holes = 0
    const bytes = new Set<number>()
    for (let frame = 0; frame <= 240; frame++) {
      shot.position3D.z = 3 * 10 ** (frame / 240)
      stage.draw(game, state)
      // oxlint-disable-next-line no-await-in-loop -- sample every submitted frame before moving the camera.
      const { colour, owner, width, height } = await stage.readTargets3D()
      bytes.add(stage.gpuBytes3D())
      let difference = 0
      for (let pixel = 0; pixel < owner.length; pixel++) {
        if (previous) difference += Math.abs(colour[pixel * 4]! - previous[pixel * 4]!)
        const x = (pixel % width) - width / 2,
          y = Math.floor(pixel / width) - height / 2
        if (Math.abs(x) < 4 && Math.abs(y) < 4 && owner[pixel] !== 42) holes++
      }
      worst = Math.max(worst, difference / (255 * width * height))
      previous = colour.slice()
    }
    id = 'glass'
    registerFigure(
      own,
      id,
      {
        ...cloud,
        positions: Float32Array.of(0, 0, 0.01, 0, 0, 0.06),
        rotations: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1),
        scales: Float32Array.of(0.3, 0.3, 0.01, 0.3, 0.3, 0.01),
        colors: new Uint8Array(6).fill(255),
        joints: new Uint16Array(8),
        weights: Float32Array.of(1, 0, 0, 0, 1, 0, 0, 0),
        opacity: Float32Array.of(0.2, 0.2),
      },
      rig,
    )
    shot.position3D.z = 0.8
    stage.draw(game, state)
    const glassBytes = stage.gpuBytes3D()
    shot.position3D.z = 2
    const glass = []
    for (let i = 0; i < 9; i++) {
      stage.draw(game, state)
      // oxlint-disable-next-line no-await-in-loop -- compare the composited centre at each transition share.
      const { width, height, colour, owner } = await stage.readTargets3D()
      const pixel = Math.floor(height / 2) * width + Math.floor(width / 2)
      const { splatSorts, splatOrderBytes } = stage.trace3D()[0]!
      glass.push({
        red: colour[pixel * 4]!,
        owner: owner[pixel],
        splatSorts,
        splatOrderBytes,
        delta: stage.gpuBytes3D() - glassBytes,
      })
    }
    // A new scene must not blend from the distant panel left by the pullback.
    id = 'panel'
    shot.position3D.z = 3
    stage.look('inspection')
    stage.draw(game, state)
    return { backend: stage.rendererName3D(), worst, holes, bytes: [...bytes], counts, glass, inspection }
  } finally {
    stage.release()
  }
}
