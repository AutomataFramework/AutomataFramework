import { DataUtils } from 'three/webgpu'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { room } from './painted-board.ts'

export { effects } from './post-effects.ts'

const width = 640,
  height = 360
const shot = { position3D: { x: 0, y: 2.5, z: 6 }, target3D: { x: 0, y: 1.72, z: 0 } }

function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  const sky = new Set<number>()
  for (let y = 0; y < 110; y++)
    for (let x = 180; x < 460; x++) {
      const offset = 4 * (y * width + x)
      sky.add(bytes[offset]! * 65536 + bytes[offset + 1]! * 256 + bytes[offset + 2]!)
    }
  const levels = new Set<number>()
  let sum = 0,
    alpha = 255
  for (let i = 0; i < bytes.length; i += 4) {
    const light = Math.round((bytes[i]! + bytes[i + 1]! + bytes[i + 2]!) / 3)
    levels.add(light)
    sum += light
    alpha = Math.min(alpha, bytes[i + 3]!)
  }
  return {
    skyColours: sky.size,
    png: canvas.toDataURL().split(',')[1]!,
    levels: levels.size,
    mean: sum / (width * height),
    alpha,
  }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { built, lamps } = room('dusk-exterior', false)
    built.surfaces.materials.glow!.emissiveStrength = 6
    const graph = graphView(owner, [], () => 0)
    const options = { lamps, time: () => 0 }
    const grid = createLook(vintage, options),
      studio = createLook(modern, options)
    const state = await definitionOf(grid)!.load(owner, graph.controls, built)
    await definitionOf(studio)!.load(owner, graph.controls, built)
    const selection = selectLook3D(
      [grid, studio],
      new Map([
        [grid, state],
        [studio, state],
      ]),
      'vintage',
      undefined,
      owner.gpu,
    )
    const problems: string[] = []
    owner.renderer.domElement.addEventListener('automata-device-lost', () => problems.push('device lost'))
    const device = (owner.renderer.backend as unknown as { device?: GPUDevice }).device
    device?.addEventListener('uncapturederror', (event) => problems.push(event.error.message))
    const readHalf = async (name: string) => {
      const bytes = await owner.read(owner.targets.get(name))
      return new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
    }
    const allocated = new Set<string>()
    const { add, destroy } = owner.targets
    owner.targets.add = (name, description) => {
      allocated.add(name)
      add(name, description)
    }
    owner.targets.destroy = () => {
      allocated.clear()
      destroy()
    }
    const build = state.nodes
    let written = new Set<string>()
    state.nodes = (...args) => {
      const nodes = build(...args)
      written = new Set(nodes.flatMap((node) => node.writes))
      return nodes
    }
    graph.sync(selection, 'medium')
    const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
    const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['retro', 'physical', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        const baseline = preset.passes.medium.post
        for (const post of [baseline, baseline === 'film' ? 'screen' : 'film', baseline] as const) {
          const film = lighting !== 'physical' && post === 'film'
          const medium = {
            ...preset.passes.medium,
            post,
            ...(lighting === 'physical' &&
              post === 'screen' && { bloomKeys: { brightness: [0.8, 1], warmth: [-1, -1] } as const }),
            ...(film && {
              hdr: true,
              exposure: 'reduction' as const,
              antiAliasing: 'temporal' as const,
              contactShadows: 4 as const,
            }),
          }
          selection.setLook3D({
            ...preset,
            lighting,
            gridLines: 0,
            passes: { ...preset.passes, medium },
            toneMap: film ? 'ACES' : preset.toneMap,
          })
          for (let i = 0; i < 2; i++)
            graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          const colour = owner.targets.get('colour')
          // oxlint-disable-next-line no-await-in-loop -- read before changing the graph on this owner.
          const pixels = await graph.readScreen()
          let highlights = 0,
            sunlit = 0,
            darkened = 0
          if (colour.description.format === 'rgba16float') {
            // oxlint-disable-next-line no-await-in-loop -- inspect the live float target before the next switch.
            const half = await readHalf('colour')
            for (const word of half) {
              if ((word & 0x7c00) === 0x7c00) throw Error('Non-finite HDR sample')
              if (word > 0x3c00 && word < 0x7c00) highlights++
            }
            if (film) {
              // oxlint-disable-next-line no-await-in-loop -- inspect the same frame before and after contact shadows.
              const [normal, copy] = await Promise.all([readHalf('normal'), readHalf('copy')])
              for (let i = 0; i < normal.length; i += 4) {
                // packLight stores the low bits of sun share in alpha and the high bits above each normal byte.
                const alpha = DataUtils.fromHalfFloat(normal[i + 3]!)
                const high = DataUtils.fromHalfFloat(Math.max(normal[i]!, normal[i + 1]!, normal[i + 2]!))
                if (alpha === 0 || (alpha === 1 && high < 256)) continue
                sunlit++
                if (copy[i]! < half[i]!) darkened++
              }
            }
          }
          if (api === 'webgl2') {
            const context = owner.renderer.getContext() as unknown as WebGL2RenderingContext
            if (context.isContextLost() || context.getError() !== context.NO_ERROR) problems.push('WebGL error')
          }
          results.push({
            lighting,
            post,
            format: colour.description.format,
            highlights,
            sunlit,
            darkened,
            ...picture(pixels),
            nodes: graph
              .trace()
              .filter((row) => !row.skipped)
              .map((row) => row.node),
            orphaned: [...allocated].filter((name) => !written.has(name)),
          })
        }
      }
      return { api: owner.gpu.api, problems, results }
    } finally {
      graph.controls.close()
    }
  })
