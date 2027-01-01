import { lampSum } from './lamp-sum.ts'
import { createSimulation, defineGame, drawFrame, engineFor, openRenderer } from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { camera, clear3D, drawModel, module3D, plainLook, render } from '../../../src/index.ts'
import { lantern } from '../../../src/light/lamps.ts'
import { createLook, vintage, modern } from '../../../src/look.ts'

import { stockMaterial } from '../../../src/look/stock.ts'
import { shop3D } from '../../vintage/hall.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { memory } from '../../lib/render-memory.ts'

const modes = ['off', 'painted', 'lamps', 'both'] as const
const materials = ['off', 'tint', 'light']
export async function painted(api: 'webgpu' | 'webgl2', model: number[]) {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const panel = shop3D(false, false)[0]!
  panel.paintedLight = new Uint8Array(18).fill(32)
  const swatches = []
  for (const [index, rgb] of [
    [16, 16, 16],
    [32, 32, 32],
    [128, 128, 128],
    [192, 137, 83],
  ].entries()) {
    const positions = panel.positions.map((value, offset) => {
      if (offset % 3 === 0) return 2.5 + (value - 2.5) / 4 + index * 0.75
      return offset % 3 === 1 ? 3.25 + (value - 0.34) / 7 : value
    })
    swatches.push({ ...panel, owner: 101 + index, positions, paintedLight: new Uint8Array(Array(6).fill(rgb).flat()) })
  }
  const plaster = { ...stockMaterial('plaster'), maps: {} }
  const scene = { meshes: [panel, ...swatches], surfaces: { materials: { plaster }, pictures: {} } }
  let lampsOnly = false
  const game = defineGame({
    modules: [
      module3D({
        looks: [
          createLook(vintage, {
            scene,
            textures: { plaster: { width: 1, height: 1, bytes: new Uint8Array([128, 128, 128, 255]) } },
            lamps: [lantern({ x: 4, y: 2.15, z: 0.7 }, 'none', 800, 1.25)],
          }),
          createLook(modern),
          plainLook(),
        ],
      }),
    ],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          clear3D(renderer, '#000000')
          camera(renderer, {
            position3D: { x: 4, y: 1.8, z: 5 },
            target3D: { x: 4, y: 1.8, z: 0 },
            projection: { type: 'orthographic', height: 4 },
          })
          for (const [index, material] of materials.entries())
            drawModel(renderer, 'tile', {
              position3D: { x: 3 + index, y: 1, z: 1 },
              scale3D: { x: 0.4, y: 0.4, z: 0.4 },
              owner: index + 1,
              material: lampsOnly && material === 'light' ? 'off' : material,
            })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest: {
      ...manifest,
      size: [128, 128],
      look3D: 'vintage',
      assets: [{ id: 'tile', kind: 'model3D', path: 'tile.glb' }],
      content: materials.map((id) => ({ id, kind: 'material3D', path: id + '.json' })),
    },
    read: async (path) => {
      if (path === 'tile.glb') return new Blob([new Uint8Array(model)])
      const id = path.split('.')[0]!
      return new Blob([
        JSON.stringify({
          format: 1,
          kind: 'material3D',
          id,
          vertexColour: id,
          colour: '#808080',
          metallic: 0,
          roughness: 1,
          emissive: '#000000',
          normalStrength: 0,
          opacity: 1,
          repeat: [1, 1],
          maps: {},
        }),
      ])
    },
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const stage = renderer.shared(render)
  stage.quality(1)
  stage.fit(128, 128)
  let time = 0
  const draw = () => drawFrame(simulation, renderer, (time += 50))
  async function picture() {
    draw()
    const target = await stage.readTargets()
    const samples = [100, 1, 2, 3, 101, 102, 103, 104].map((id) => {
      const sum = [0, 0, 0]
      let count = 0
      for (const [index, label] of target.owner.entries())
        if (label === id) {
          count++
          for (let channel = 0; channel < 3; channel++)
            sum[channel] = sum[channel]! + target.colour[4 * index + channel]!
        }
      if (!count)
        throw Error('Missing surface ' + id + ' in ' + stage.look().lighting + ' ' + [...new Set(target.owner)])
      return sum.map((value) => Math.round(value / count))
    })
    const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(target.colour))
    return {
      samples,
      presented: new Uint8Array(hash).toHex(),
      width: target.width,
      height: target.height,
      omitted: stage.trace3D().some((row) => row.reason === 'vertexColour: light omitted'),
    }
  }
  const pictures: Record<string, Awaited<ReturnType<typeof picture>>> = {}
  for (const vertexLight of modes) {
    // The 0c lamps-only control predates imported light in retro. Capture that control and the lit material separately.
    lampsOnly = vertexLight === 'lamps'
    stage.setLook({
      lighting: vertexLight === 'painted' || vertexLight === 'both' ? 'painted' : 'retro',
      painted: { vertexLamps: vertexLight === 'both' || vertexLight === 'lamps' },
      gridLines: 0,
    })
    // oxlint-disable-next-line no-await-in-loop -- each read belongs to the current look
    pictures[vertexLight] = await picture()
    if (lampsOnly) {
      lampsOnly = false
      // oxlint-disable-next-line no-await-in-loop -- compare the same lighting with the stream enabled.
      pictures.litLamps = await picture()
    }
  }
  draw()
  const before = memory(owner)
  for (let i = 0; i < 32; i++) draw()
  const after = memory(owner)
  for (const name of ['modern', 'plain']) {
    stage.setLook(name)
    // oxlint-disable-next-line no-await-in-loop -- read the trace before switching looks
    pictures[name] = await picture()
  }
  return { api: owner.gpu.api, pictures, before, after, lamps: await lampSum(owner) }
}
