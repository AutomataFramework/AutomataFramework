import { createSimulationHost } from '@automataframework/core'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox, drawSprite3D } from '../../../src/index.ts'
import { compose, qualityPresets } from '../../../src/scene.ts'
import { referenceEV } from '../../../src/modern.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { renderLines } from '../../../src/appearance/lines.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { physicalNodes } from '../../../src/look-engine/physical/nodes.ts'
import { vintageNodes } from '../../../src/look-engine/retro/nodes.ts'
import { vintageDefaults } from '../../../src/look-engine/grid/settings.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { manifest } from '../../lib/blockout/game.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }
import { frame } from './frame.ts'

const same = (a: Uint8Array, b: Uint8Array) => a.every((byte, index) => byte === b[index])
const size = 96
const middle = size / 2
const origin = { x: 0, y: 0, z: 0 }
const projection = compose({ ...origin, z: 0.5 }, undefined, { x: 1, y: 1, z: -0.25 })

async function wisp() {
  const canvas = new OffscreenCanvas(72, 32)
  const brush = canvas.getContext('2d')!
  for (let x = 0; x < canvas.width; x++) {
    const alpha = Math.min(1, (x + 1) / 32, (canvas.width - x) / 32)
    brush.fillStyle = 'rgba(255,255,255,' + alpha + ')'
    brush.fillRect(x, 0, 1, canvas.height)
  }
  return canvas.convertToBlob()
}

export const lateCards = (api: Api) =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const file = { ...brick, colour: '#ffffff', linearColour: [1, 1, 1], maps: {}, shading: 'unlit', afterFinish: true }
    await drawing.load({
      manifest: {
        ...manifest,
        assets: [{ id: 'wisp', kind: 'image', path: 'wisp.png' }],
        content: [{ id: 'brick', kind: 'material3D', path: 'brick.json' }],
      },
      read: async (path) => (path.endsWith('.png') ? wisp() : new Blob([JSON.stringify(file)])),
    })
    owner.renderer.setSize(size, size, false)
    const { targets } = owner
    const view = frame(size, size)
    async function look(name: 'vintage' | 'modern' | 'hdr', scaled = false) {
      targets.destroy()
      targets.resize(size, size)
      const retro = name === 'vintage'
      const passes = {
        ...qualityPresets.low,
        ...(scaled && { lineDistance: { near: 2, far: 10, farScale: 0.5 } }),
        antiAliasing: 'off' as const,
        ...(name === 'hdr' && { hdr: true, bloom: 2, exposure: 'reduction' as const }),
      }
      const nodes = retro
        ? vintageNodes(owner, { ...vintageDefaults, edges: true, bloom: false }, null, passes, true, scaled ? size : 0)
        : physicalNodes(
            owner,
            passes,
            { splatLod: vintageDefaults.splatLod, film: { manualEV100: referenceEV, jitter: false } },
            null,
            false,
            undefined,
            true,
            true,
          )
      const graph = createRenderGraph3D(owner, nodes)
      const red = '#ff0000',
        blue = '#0000ff'
      async function capture(cards: [string, number, number][], wall = false, current = view) {
        drawing.begin()
        drawBox(renderer, {
          position3D: { ...origin, z: wall ? 1.3 : -1 },
          scale3D: { x: 3, y: 3, z: 0.1 },
          owner: 1,
          shading: 'unlit',
          color: '#cccccc',
        })
        drawBox(renderer, {
          position3D: origin,
          scale3D: { x: 0.875, y: 1.25, z: 0.25 },
          owner: 2,
          shading: 'unlit',
          color: '#ffffff',
        })
        for (const [colour, z, alpha] of cards)
          drawSprite3D(renderer, 'wisp', {
            position3D: { ...origin, z },
            material: 'brick',
            colour,
            alpha,
            pixelsPerUnit: 48,
            filter: 'linear',
            castsShadow: true,
          })
        graph.run({ ...current, draws: drawing.list(projection, () => {}) })
        const [pixels, labels, depth] = await Promise.all(
          [retro ? 'finished' : 'screen', 'owner', 'depth'].map((key) => owner.read(targets.get(key))),
        )
        const trace = graph.trace()
        const late = trace.find((row) => row.node === 'late-cards')!
        return {
          pixels: pixels!,
          labels: labels!,
          depth: depth!,
          late,
          shadow: trace.find((row) => row.node.startsWith('shadow'))?.draws,
        }
      }
      try {
        const before = await capture([])
        const soft = await capture([[blue, 0.6, 1]])
        const front = await capture([], true)
        const hidden = await capture([[blue, 0.6, 1]], true)
        const pair = await capture([
          [red, 0.8, 0.5],
          [blue, 0.5, 0.5],
        ])
        const reversed = await capture([
          [blue, 0.5, 0.5],
          [red, 0.8, 0.5],
        ])
        const swapped = await capture([
          [red, 0.5, 0.5],
          [blue, 0.8, 0.5],
        ])
        const empty = await capture([])
        const columns = new Set<number>()
        if (scaled) {
          const lines = renderLines({ gridLines: size }, passes, 10, size, view, 0)
          const far = { ...frame(lines, lines), lines, camera: { ...view.camera, position3D: { ...origin, z: 10 } } }
          const background = await capture([], false, far)
          const card = await capture([[blue, 0.6, 1]], false, far)
          card.pixels.forEach((byte, index) => {
            if (byte !== background.pixels[index]) columns.add(Math.floor(index / 4) % size)
          })
        }
        const pixel = (bytes: Uint8Array, x: number) => {
          const at = (middle * size + x) * 4
          return Array.from(bytes.slice(at, at + 3))
        }
        const edge = middle + 20
        const colours = (picture: typeof pair) => pixel(picture.pixels, middle)
        return {
          name,
          scaledColumns: scaled ? [Math.min(...columns), Math.max(...columns)] : undefined,
          names: graph.names,
          skipped: before.late,
          drawn: soft.late,
          ink: pixel(before.pixels, edge),
          through: pixel(soft.pixels, edge),
          inside: pixel(soft.pixels, edge - 1),
          centre: colours(soft),
          rim: pixel(soft.pixels, middle + 35),
          owners: same(before.labels, soft.labels),
          depth: same(before.depth, soft.depth),
          shadows: before.shadow === soft.shadow,
          wall: same(front.pixels, hidden.pixels),
          stable: same(pair.pixels, reversed.pixels),
          pair: colours(pair),
          swapped: colours(swapped),
          unchanged: same(before.pixels, empty.pixels),
        }
      } finally {
        graph.destroy()
      }
    }
    return {
      backend: owner.gpu.api,
      results: [await look('vintage'), await look('vintage', true), await look('modern'), await look('hdr')],
    }
  })
