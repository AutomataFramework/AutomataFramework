import { lampSum } from './lamp-sum.ts'
import { createSimulation, defineGame, drawFrame, engineFor, openRenderer } from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { camera, clear3D, drawModel, module3D, plainLook, render } from '../../../src/index.ts'
import { lantern } from '../../../src/light/lamps.ts'
import { vintageLook } from '../../../src/vintage.ts'
import { modernLook } from '../../../src/modern.ts'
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
  panel.paintedLight = Uint8Array.from(Array.from({ length: 6 }, () => [28, 128, 240]).flat())
  const plaster = { ...stockMaterial('plaster'), maps: {} }
  const scene = { meshes: [panel], surfaces: { materials: { plaster }, pictures: {} } }
  const game = defineGame({
    modules: [
      module3D({
        looks: [
          vintageLook({ scene, pointLights: [lantern({ x: 4, y: 2.45, z: 0.7 }, 'none', 800, 1.65)] }),
          modernLook(),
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
              material,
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
    const samples = [100, 1, 2, 3].map((id) => {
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
    stage.setLook({ vertexLight, gridLines: 0 })
    // oxlint-disable-next-line no-await-in-loop -- each read belongs to the current look
    pictures[vertexLight] = await picture()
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
