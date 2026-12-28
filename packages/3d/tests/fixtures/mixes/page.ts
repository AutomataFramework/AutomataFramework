import type { WebGPURenderer } from 'three/webgpu'
import { createSimulationHost, newState, type Game } from '@automataframework/core'
import { crtFilter, gradeFilter, paletteSnapFilter } from '@automataframework/core/render'
import colours from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }
import { camera, clear3D, drawPlane, plainLook, type Shot } from '../../../src/index.ts'
import type { Surface } from '../../../src/stage/stage.ts'
import { vintageLook } from '../../../src/vintage.ts'
import { modernLook } from '../../../src/modern.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { fixtureStage } from '../../lib/stage.ts'
import { calibrationBox } from '../calibration/box.ts'
import { motionFrames, station, type Motion } from './motion.ts'
import type { Mix } from './mixes.ts'
import { settledGrowth, stillSettings } from './settings.ts'

const scene = {
  meshes: [
    calibrationBox({ x: 0, y: 1, z: 0 }, 2, 'brick', 1),
    calibrationBox({ x: 0, y: 2.5, z: 0 }, 1, 'brass', 2),
    calibrationBox({ x: -2, y: 0.6, z: 1 }, 1.2, 'wood', 3),
    // Leave the sight lines to the shadow caster clear on both approaches.
    ...[0, 1, 2, 3, 5, 6, 8, 9, 10, 11].map((index) => {
      const angle = (index * Math.PI) / 6
      const size = 1 + (index % 3)
      const centre = { x: 7 * Math.sin(angle), y: size / 2, z: 3 - 7 * Math.cos(angle) }
      return calibrationBox(centre, size, index % 2 ? 'iron' : 'stone', index + 4)
    }),
  ],
  opacity: (owner: number) => (owner === 3 ? 0.6 : 1),
}
const palette = {
  brick: {
    width: 2,
    height: 2,
    bytes: new Uint8Array([211, 112, 76, 255, 98, 62, 60, 255, 98, 62, 60, 255, 211, 112, 76, 255]),
  },
}
const read = async (path: string) =>
  path === 'ink.json' ? new Blob([JSON.stringify(colours)]) : (await fetch(path)).blob()

export function manualFrames(three: Pick<WebGPURenderer, 'frameAutoUpdate' | 'updateFrame'>, draw: () => void) {
  three.frameAutoUpdate = false
  return (frames: number) => {
    for (let frame = 0; frame < frames; frame++) {
      three.updateFrame()
      draw()
    }
  }
}

export async function capture(request: Mix | Motion) {
  using host = createSimulationHost()
  const still = 'lighting' in request
  const files = { ...manifest, content: [{ id: colours.id, kind: colours.kind, path: 'ink.json' }] }
  const snap = await paletteSnapFilter.open!(files, read)
  const open = fixtureStage(
    {
      scene,
      looks: [plainLook(), vintageLook({ palette }), modernLook({ palette })],
      filters: [gradeFilter, snap, crtFilter],
      now: () => 0,
      look: still ? stillSettings(request).look : request.name,
    },
    host,
  )
  const stage = await open({ parent: document.body, manifest: files, pixelArt: false, read })
  try {
    stage.looks!.setQuality(request.quality)
    const look = stage.look()
    const grown = settledGrowth(look)
    stage.setWeather(look.atmosphere, 1, grown)
    stage.fit(still ? 1280 : 320, still ? 720 : 180)
    const renderer = fixtureRenderer(host)
    let shot: Shot
    const game: Game<number> = {
      init: () => 0,
      update: (state) => state,
      draw() {
        clear3D(renderer, '#83a8ba')
        camera(renderer, shot)
        drawPlane(renderer, {
          position3D: { x: 0, y: 0, z: 0 },
          scale3D: { x: 48, y: 1, z: 48 },
          color: '#c9bda0',
          owner: 20,
        })
      },
    }
    const state = newState(game, { players: 1, seed: 20261227 }, host)
    const three = (stage as typeof stage & Surface).views.owner.renderer
    const draw = manualFrames(three, () => stage.draw(game, state))
    const backend = stage.rendererName3D()
    const { width, height } = stage.canvas
    const columns = still ? 1 : 6
    const sheet = document.createElement('canvas')
    sheet.width = columns * width
    sheet.height = (still ? 1 : 5) * height
    const context = sheet.getContext('2d')!
    const steps = still ? [{ pose: station(2), frames: 12, tile: 0 }] : motionFrames(request, backend === 'webgl2')
    for (const { pose, frames, tile } of steps) {
      // WebKit reuses the first WebGPU canvas snapshot until the next presentation.
      // oxlint-disable-next-line no-await-in-loop -- draw and copy each pose in its own animation frame
      if (!still) await new Promise(requestAnimationFrame)
      shot = pose
      draw(frames)
      if (tile !== undefined)
        context.drawImage(stage.canvas, (tile % columns) * width, Math.floor(tile / columns) * height)
    }
    const pixels = context.getImageData(0, 0, sheet.width, sheet.height).data
    return {
      width: sheet.width,
      height: sheet.height,
      renderer: backend,
      look,
      grown,
      lowered: stage.lowered(),
      trace: stage.trace3D(),
      rgba: new Uint8Array(pixels.buffer).toBase64(),
    }
  } finally {
    stage.release()
  }
}
