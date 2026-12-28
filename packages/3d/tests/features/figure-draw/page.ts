import { createEngine, createSimulationHost, newState, type Game } from '@automataframework/core'
import { vec3 } from 'three/tsl'
import {
  camera,
  clear3D,
  drawFigure,
  registerFigure,
  updateFigure,
  plainLook,
  addFigureDeformer,
} from '../../../src/index.ts'
import { readSkinnedCloud } from '../../../src/scene.ts'
import { beginDeformation } from '../../../src/figure-draw/deform/deformers.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { fixtureStage } from '../../lib/stage.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { bindCloth } from '../../../src/figure-draw/cloth/binding.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { cloud, mesh, origin } from '../figure-live/parts.ts'
import { skeleton, stride } from './walk.ts'
import { bend } from '../../../../../tests/fixtures/external-extension/bend.ts'

export async function outside(bytes: number[]) {
  const file = readSkinnedCloud('dust.glb', Uint8Array.from(bytes), skeleton)
  if (!file.ok) throw Error(file.problems[0]!.message)
  const engine = createEngine(),
    host = createSimulationHost()
  const stage = await fixtureStage(
    { looks: [plainLook()] },
    host,
  )({
    parent: document.body,
    pixelArt: false,
    manifest: { ...manifest, size: [256, 256], look3D: 'plain' },
    read: async () => {
      throw Error('Unexpected asset')
    },
  })
  try {
    stage.limitPixelRatio(1)
    stage.fit(256, 256)
    stage.quality(2)
    registerFigure(host, 'outside', file.value, skeleton)
    registerFigure(
      host,
      'surface',
      { ...mesh, regions: Uint8Array.of(1, 1, 1), morphs: { slide: Float32Array.of(1.4, 0, 0, 1.4, 0, 0, 1.4, 0, 0) } },
      skeleton,
    )
    let tick = 0
    const game: Game<number> = {
      init: () => 0,
      update: (state) => state,
      draw() {
        const renderer = fixtureRenderer(host)
        beginDeformation(engine, renderer, tick)
        clear3D(renderer, '#000000')
        camera(renderer, { position3D: { ...origin, x: tick / 200, z: 3 + tick / 50 }, target3D: origin })
        drawFigure(renderer, 'outside', stride(tick), { owner: 43, shading: 'unlit' })
        drawFigure(renderer, 'surface', stride(tick), { owner: 44, shading: 'unlit', morphs: { slide: tick / 30 } })
      },
    }
    const state = newState(game, { players: 1, seed: 1 }, host)
    async function read(at: number) {
      tick = at
      stage.draw(game, state)
      const { owner, width } = await stage.readTargets3D()
      function centre(id: number) {
        let total = 0,
          count = 0
        for (const [index, value] of owner.entries())
          if (value === id) {
            total += index % width
            count++
          }
        return count ? total / count : -1
      }
      return { cloud: centre(43), mesh: centre(44) }
    }
    const start = await read(0)
    addFigureDeformer(engine, bend)
    addFigureDeformer(engine, {
      id: 'shift',
      order: 1,
      stage: 'beforeSkin',
      node: (point) => ({ ...point, position: point.position.add(vec3(0, -0.25, 0)) }),
    })
    const end = await read(30)
    updateFigure(host, 'outside', { mask: { regions: new Uint32Array(8) } })
    updateFigure(host, 'surface', { posed: true })
    const hidden = await read(30)
    updateFigure(host, 'outside', { replace: cloud })
    const small = await read(30)
    updateFigure(host, 'outside', { replace: file.value[0]! })
    updateFigure(host, 'surface', { posed: false })
    const replay = await read(30)
    const attributes = new Float32Array(24)
    for (const index of [4, 12, 20]) attributes[index] = 1
    bindCloth(draws(host).get('surface')!.parts[0]!, {
      order: [0, 1],
      rig: { joints: [skeleton.joints[0]!, { ...skeleton.joints[1]!, parent: 0 }] },
      attributes,
      particles: [{ kind: 'flexion', joint: 1, gain: 0.5, direction: [-1, 0, 0] }],
    })
    const unfold = addFigureDeformer(engine, {
      id: 'fold',
      stage: 'beforeSkin',
      order: -1,
      update({ bones }) {
        bones[12] = bones[17] = -1
      },
    })
    const folded = await read(30)
    unfold()
    return { start, end, hidden, small, replay, folded, unfolded: await read(30), backend: stage.rendererName3D() }
  } finally {
    stage.release()
  }
}
