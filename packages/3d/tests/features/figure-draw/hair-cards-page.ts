import { createSimulationHost } from '@automataframework/core'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox, drawFigure, registerFigure, type FigureMesh } from '../../../src/index.ts'
import { compose, qualityPresets } from '../../../src/scene.ts'
import { matricesForShot } from '../../../src/cameras/camera.ts'
import { referenceEV } from '../../../src/modern.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { figureList } from '../../../src/figure-draw/frame.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { physicalNodes } from '../../../src/look-engine/physical/nodes.ts'
import { vintageNodes } from '../../../src/look-engine/retro/nodes.ts'
import { vintageDefaults } from '../../../src/look-engine/grid/settings.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { pickingView } from '../../../src/picking/view.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { origin, rig } from '../figure-live/parts.ts'
import { frame } from '../render-graph/frame.ts'

const size = 96
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i])
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const
function strip(layer: number, z: number, halfWidth: number, height: number, cosine = 1): FigureMesh {
  const sine = Math.sqrt(1 - cosine ** 2)
  const bytes = new Uint8Array(72 * 4).fill(255)
  if (layer)
    for (let i = 0; i < 72; i++)
      bytes.set([0, 0, 255, Math.round(255 * Math.min(1, (i + 1) / 32, (72 - i) / 32))], 4 * i)
  return {
    kind: 'mesh',
    layer,
    afterFinish: layer > 0,
    positions: Float32Array.from(
      corners.flatMap(([x, y]) => [x * halfWidth * cosine, y * height, z - x * halfWidth * sine]),
    ),
    normals: Float32Array.from(corners.flatMap(() => [sine, 0, cosine])),
    indices: Uint32Array.of(0, 1, 2, 0, 2, 3),
    joints: new Uint16Array(16),
    weights: Float32Array.from(corners.flatMap(() => [1, 0, 0, 0])),
    uvs: Float32Array.of(0, 0, 1, 0, 1, 1, 0, 1),
    texture: { width: 72, height: 1, bytes },
  }
}

export const hairCards = (api: Api) =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host),
      backend = batchStore3D()
    const drawing = drawing3D(renderer, backend)
    const list = figureList(drawing.list)
    const live = liveFigures3D(host, backend, draws(host))
    // Distinct rest depths identify all four submitted meshes independently of their posed roots.
    for (const id of [1, 2])
      registerFigure(
        host,
        'head' + id,
        [strip(0, 0, 0.4375, 0.625), strip(2, id * 0.1 + 0.02, 0.25, 0.1), strip(1, id * 0.1 + 0.01, 0.75, 0.35)],
        rig,
      )
    registerFigure(host, 'edge', strip(1, 0.6, 0.48, 0.35, 0.09), rig)
    owner.renderer.setSize(size, size, false)
    const { targets } = owner
    const view = frame(size, size)
    async function look(retro: boolean) {
      targets.destroy()
      targets.resize(size, size)
      const passes = { ...qualityPresets.low, antiAliasing: 'off' as const }
      const nodes = retro
        ? vintageNodes(owner, { ...vintageDefaults, edges: true, bloom: false }, null, passes, true)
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
      const order: number[] = []
      const late = nodes.find((node) => node.name === 'late-cards')!
      const { build } = late
      late.build = (context) =>
        build({
          ...context,
          scene(pass) {
            const scene = pass.scene!
            scene.onBeforeRender = () => {
              for (const child of scene.children)
                child.onBeforeRender = (_renderer, _scene, _camera, geometry) => {
                  order.push(Math.round(100 * geometry.getAttribute('position').getZ(0)))
                }
            }
            return context.scene(pass)
          },
        })
      const graph = createRenderGraph3D(owner, nodes)
      const draw = (mask: number, angle = 0, pair = false, edge = false) => {
        drawing.begin()
        order.length = 0
        const camera = { ...view.camera, position3D: { x: 3 * Math.sin(angle), y: 0, z: 3 * Math.cos(angle) } }
        const projection = matricesForShot(camera, [size, size], {
          left: 0,
          top: 0,
          right: size,
          bottom: size,
        }).toPicture
        drawBox(renderer, {
          position3D: { ...origin, z: -1 },
          scale3D: { x: 3, y: 3, z: 0.1 },
          owner: 9,
          shading: 'unlit',
          color: '#cccccc',
        })
        for (const id of pair ? [1, 2] : [1]) {
          const root = [...compose({ ...origin, z: pair ? (id === 1 ? 0.4 : -0.4) : 0 })]
          drawFigure(renderer, 'head' + id, { root, matrices: root }, { owner: id, layerMask: mask, shading: 'unlit' })
        }
        if (edge) drawFigure(renderer, 'edge', { matrices: [...compose(origin)] }, { owner: 3, shading: 'unlit' })
        const current = { ...view, camera, draws: list(projection, () => {}) }
        graph.run(current)
        return current
      }
      async function capture(mask: number, edge = false) {
        const current = draw(mask, 0, false, edge)
        if (edge && order.length !== 1) throw Error('Expected one edge-on draw')
        const [image, labels, depth, shadow] = await Promise.all(
          [retro ? 'finished' : 'screen', 'owner', 'depth', retro ? 'shadow' : 'shadows'].map((name) =>
            owner.read(targets.get(name)),
          ),
        )
        const pick = await pickingView(owner, current).object(0.5, 0.5)
        const pixel = (x: number, y = 48) => Array.from(image!.slice((y * size + x) * 4, (y * size + x) * 4 + 3))
        return {
          labels: labels!,
          depth: depth!,
          shadow: shadow!,
          pick,
          pixel,
          late: graph.trace().find((row) => row.node === 'late-cards')!,
        }
      }
      try {
        const solid = await capture(1)
        const soft = await capture(3)
        const edge = await capture(1, true)
        const layouts = new Set<string>()
        for (const pair of [false, true]) {
          draw(7, 0, pair)
          const bytes = new Set<string>()
          for (let tick = 0; tick < 120; tick++) {
            const angle = (Math.PI * (tick + 0.5)) / 60
            draw(7, angle, pair)
            const expected = !pair ? '11,12' : Math.cos(angle) > 0 ? '21,22,11,12' : '11,12,21,22'
            if (order.join() !== expected) throw Error('Frame ' + tick + ' drew ' + order + ' instead of ' + expected)
            layouts.add(order.join())
            bytes.add(JSON.stringify([owner.bytes(), backend.bytes()]))
          }
          if (bytes.size !== 1) throw Error('GPU allocations changed during the orbit')
        }
        return {
          layouts: [...layouts].toSorted(),
          skipped: solid.late,
          drawn: soft.late,
          owners: same(solid.labels, soft.labels),
          depth: same(solid.depth, soft.depth),
          shadows: same(solid.shadow, soft.shadow),
          picks: [solid.pick, soft.pick],
          ink: solid.pixel(68),
          through: soft.pixel(68),
          inside: soft.pixel(67),
          rim: soft.pixel(83),
          centre: soft.pixel(48),
          outside: solid.pixel(83),
          outline: same(Uint8Array.from(solid.pixel(68, 25)), Uint8Array.from(soft.pixel(68, 25))),
          edgeAlpha: (solid.pixel(48)[0]! - edge.pixel(48)[0]!) / (solid.pixel(48)[0]! - soft.pixel(48)[0]!),
        }
      } finally {
        graph.destroy()
      }
    }
    try {
      return { api: owner.gpu.api, results: [await look(true), await look(false)] }
    } finally {
      live.close()
    }
  })
