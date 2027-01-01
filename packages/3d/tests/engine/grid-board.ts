import type { Batch } from '../../src/geometry/batches.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import { place3D } from '../../src/surfaces/surfaces.ts'
import { spriteDraws } from '../../src/sprites/submit.ts'
import { translucent } from '../../src/figure-draw/splats/split.ts'
import { DataUtils, InstancedBufferAttribute } from 'three/webgpu'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { stockPalette } from '../../src/look/palette.ts'
import { manifest } from '../lib/blockout/game.ts'
import { calibrationBox } from '../fixtures/calibration/box.ts'
import type { LookSettings } from '../../src/appearance/types.ts'

const width = 640,
  height = 360
const grid = { vertexSnap: 120, affineWarp: 0.75 }
const pattern = (red: number, green: number) => ({
  width: 2,
  height: 2,
  bytes: Uint8Array.from([red, green, 32, 255, 38, 48, 96, 255, 38, 48, 96, 255, red, green, 32, 255]),
})

function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  const levels = new Set(new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4))
  return { png: canvas.toDataURL().split(',')[1]!, colours: levels.size }
}

type Readback = Awaited<ReturnType<ReturnType<typeof graphView>['read']>>
function coverage(opaque: Readback, clear: Readback, faded: Readback, blended: Readback) {
  let visible = 0,
    samples = 0,
    errors = 0,
    blendedSamples = 0
  for (let y = 140; y < 220; y++)
    for (let x = 280; x < 360; x++) {
      const index = y * width + x
      const covered = (x + y) % 2 === 1
      const expected = covered ? opaque : clear
      const offset = index * 4
      const same = (a: Readback, b: Readback) =>
        a.colour.slice(offset, offset + 3).every((value, i) => value === b.colour[offset + i])
      if (opaque.owner[index] !== 1 || clear.owner[index] === 1 || opaque.depth[index] === clear.depth[index]) continue
      samples++
      if (faded.owner[index] === 1) visible++
      if (!same(blended, opaque) && !same(blended, clear)) blendedSamples++
      if (
        faded.owner[index] !== expected.owner[index] ||
        faded.depth[index] !== expected.depth[index] ||
        !same(faded, expected)
      )
        errors++
    }
  return { visible, samples, errors, blendedSamples }
}

function figures(matrix: Float32Array<ArrayBuffer>) {
  const position3D = { x: 0, y: 2.3, z: 2 }
  const light = { sunDirection3D: { x: 0, y: 0, z: 1 }, ambient: 1 }
  const atlas = { width: 1, height: 1, bytes: Uint8Array.of(32, 240, 64, 128) }
  const sprite = spriteDraws(new Map([['green', atlas]]), new Map())(
    { picture: 'green', sprite: { position3D, cutout: 0, pixelsPerUnit: 0.5 } },
    { position3D },
    8,
    [],
    matrix,
    light,
  )
  function batch(pass: 'mesh' | 'splat', vertices: Float32Array<ArrayBuffer>): Batch {
    const draw: Batch = { geometry: { program: { pass }, vertices }, uniforms: new Float32Array(batchFloats) }
    place3D(draw, { position3D }, matrix, light, 9)
    return draw
  }
  const triangle = [
    [-2, -1],
    [2, -1],
    [0, 2],
  ].flatMap((point) => point.concat(0, 0, 0, 1, 0, 0, 0, 1, 0))
  const mesh = batch('mesh', Float32Array.from(triangle))
  const splat = batch('splat', Float32Array.of(0, 0, 0, 0.6, 0, 0, 0, 0.6, 0, 0, 0, 0.1, 0, 1, 0, 0.6))
  translucent.set(splat, { order: new InstancedBufferAttribute(new Uint32Array([0]), 1) })
  return { mesh, splat, sprite }
}

function figureCoverage(background: Uint8Array, full: Uint8Array, faded: Uint8Array) {
  let samples = 0,
    errors = 0
  for (let y = 120; y < 240; y++)
    for (let x = 260; x < 380; x++) {
      const offset = (y * width + x) * 4
      const same = (left: Uint8Array, right: Uint8Array) =>
        left.subarray(offset, offset + 4).every((value, index) => value === right[offset + index])
      if (same(full, background)) continue
      samples++
      if (!same(faded, (x + y) % 2 ? full : background)) errors++
    }
  return { samples, errors }
}

export const gridBoard = (api: Api) =>
  withOwner(api, async (owner) => {
    let opacity = 1
    const built = {
      meshes: [
        calibrationBox({ x: 0, y: 2.3, z: 0 }, 2.1, 'brick', 1),
        calibrationBox({ x: -2.1, y: 1, z: -0.9 }, 1.7, 'stone', 2),
        calibrationBox({ x: 3.1, y: 1.2, z: -1 }, 2, 'wood', 3),
        calibrationBox({ x: 0, y: -5, z: 1.5 }, 10, 'slate', 4),
      ],
      opacity: (id: number) => (id === 1 ? opacity : 1),
    }
    const source = { brick: pattern(248, 180), stone: pattern(110, 200), slate: pattern(240, 216) }
    const palette = { brick: pattern(32, 255) }
    const options = {
      textures: source,
      palette,
      materials: Object.fromEntries(Object.entries(source).map(([name, texture]) => [name, { texture }])),
      time: () => 0,
    }
    const graph = graphView(owner, [], () => 0, [(await stockPalette(manifest))!])
    const studio = createLook(modern, options),
      retro = createLook(vintage, options)
    const state = await definitionOf(studio)!.load(owner, graph.controls, built)
    await definitionOf(retro)!.load(owner, graph.controls, built)
    const looks = [studio, retro]
    const states = new Map(looks.map((look) => [look, state]))
    const selection = selectLook3D(looks, states, 'modern', undefined, owner.gpu)
    graph.sync(selection, 'medium')
    const results = []
    owner.renderer.frameAutoUpdate = false
    const draw = (x = 0, figure?: Batch, weight = 1) => {
      owner.renderer.updateFrame()
      const shot = { position3D: { x, y: 2.3, z: 6 }, target3D: { x, y: 2.3, z: 0 } }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      const program = figure?.geometry.program ?? { pass: 'mesh' as const }
      const draws = figure ? [figure] : []
      const solid = { background: [0, 0, 0, 1], draws: weight === 1 ? draws : [], program }
      const faded = weight < 1 ? [{ draws, weight, program, distance: 4, owner: 9 }] : []
      graph.draw({ solid, projection: matrix, faded }, shot, { postSolid() {}, beforePresent() {} })
      return matrix
    }
    async function capture(name: string) {
      const bytes = await graph.readScreen()
      return { name, ...picture(bytes), rows: owner.targets.height }
    }
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const [suffix, controls] of [
          ['off', {}],
          ['snap', { vertexSnap: 120 }],
          ['on', grid],
          ['reset', {}],
        ] as const) {
          selection.setLook3D(preset.id)
          selection.setLook3D({ lighting, ...controls })
          draw()
          // oxlint-disable-next-line no-await-in-loop -- read each look before replacing the graph.
          results.push(await capture(lighting + '-' + suffix))
        }
      }
      selection.setLook3D('modern')
      const medium = { ...modern.passes.low, post: 'screen' as const, bloom: 0, resolutionScale: 1 as const }
      const passes = { ...modern.passes, medium }
      const fade = async (weight: number, ditherFades: boolean) => {
        opacity = weight
        selection.setLook3D({ passes, ditherFades })
        draw()
        const read = await graph.read()
        return { ...read, colour: await owner.read(owner.targets.get('colour')) }
      }
      const opaque = await fade(1, true)
      const clear = await fade(0, true)
      const blended = await fade(0.5, false)
      results.push(await capture('fade-off'))
      const faded = await fade(0.5, true)
      results.push(await capture('fade-on'))
      opacity = 1
      const batches = figures(draw())
      const colour = () => owner.read(owner.targets.get('colour'))
      const background = await colour()
      const compareFigure = async (kind: keyof typeof batches) => {
        const batch = batches[kind]
        draw(0, batch)
        const full = await colour()
        draw(0, batch, 0.5)
        const pixels = await colour()
        results.push(await capture('fade-' + kind))
        return figureCoverage(background, full, pixels)
      }
      const figuresFaded = {
        mesh: await compareFigure('mesh'),
        splat: await compareFigure('splat'),
        sprite: await compareFigure('sprite'),
      }
      const pixel = { id: 'pixel', name: 'pixel', on: true, settings: { fit: 'nearest' } }
      const snap = { id: 'palette', name: 'paletteSnap', on: true, settings: { palette: 'automata56' } }
      for (const [name, textures, filters, paletteTable] of [
        ['grid-off', 'source', [pixel], 0],
        ['grid-textures', 'palette', [pixel], 0],
        ['grid-exact', 'palette', [pixel, snap], 0],
        ['grid-table', 'palette', [pixel, snap], 64],
      ] as const) {
        selection.setLook3D({
          gridLines: 240,
          textures,
          filters,
          passes: { ...passes, medium: { ...medium, paletteTable } },
        })
        draw()
        // oxlint-disable-next-line no-await-in-loop -- each lookup runs on the same targets.
        results.push(await capture(name))
      }
      const table = selection.passes().paletteTable
      // Exercise the temporal shader directly on WebGL2 too. Its normal quality fit selects fast AA.
      const temporal = selectLook3D(looks, states, 'modern')
      graph.sync(temporal, 'medium')
      const film: LookSettings['passes']['medium'] = {
        ...modern.passes.medium,
        refraction: false,
        ambientOcclusion: 'off',
        contactShadows: 0,
        bloom: 0,
        exposure: 'areas',
        clusteredLights: false,
        resolutionScale: 1,
      }
      temporal.setLook3D({ ...grid, jitter: false, passes: { ...passes, medium: film } })
      const matrix = draw()
      const first = await graph.read()
      // A fractional pan moves the face one full grid cell. Unsnapped motion would be shorter.
      const columns = Math.round((width * grid.vertexSnap) / height)
      draw((0.9 * 2 * (6 - 2.1 / 2)) / (columns * matrix[0]!))
      const second = await graph.read()
      const bytes = await owner.read(owner.targets.get('velocity'))
      const motion = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
      const edge = (frame: Readback) => frame.owner.indexOf(1, width * 180)
      const shift = edge(second) - edge(first)
      let errors = 0
      for (let x = 280; x < 360; x++) {
        const offset = 2 * (180 * width + x)
        const distance = DataUtils.fromHalfFloat(motion[offset]!) * width
        if (Math.abs(distance - shift) > 0.01 || motion[offset + 1]! & 0x7fff) errors++
      }
      results.push(await capture('temporal-pan'))
      const half = async (target: string) => {
        const pixels = await owner.read(owner.targets.get(target))
        return new Uint16Array(pixels.buffer, pixels.byteOffset, pixels.byteLength / 2)
      }
      const [current, resolved] = await Promise.all([half('colour'), half('resolved')])
      let trail = 0,
        exposed = 0
      for (let i = 0; i < first.owner.length; i++) {
        if (first.owner[i] !== 1 || second.owner[i] === 1) continue
        for (let channel = 0; channel < 3; channel++) {
          const at = i * 4 + channel
          trail = Math.max(
            trail,
            Math.abs(DataUtils.fromHalfFloat(current[at]!) - DataUtils.fromHalfFloat(resolved[at]!)),
          )
        }
        exposed++
      }
      // A warp-only pan stays fractional. Snapped vertices move exactly one virtual cell.
      async function checkMotion(lighting: 'physical' | 'retro' | 'painted', warpOnly: boolean) {
        temporal.setLook3D('modern')
        temporal.setLook3D({
          lighting,
          jitter: true,
          passes: { ...passes, medium: film },
          ...(warpOnly
            ? { gridLines: height, filters: [{ ...pixel, settings: { fit: 'nearest', snap: false, warp: 0.5 } }] }
            : grid),
        })
        const view = draw()
        const sample = async (pan: number, expected: number) => {
          draw(pan)
          const values = await half('velocity')
          let error = 0
          for (let x = 280; x < 360; x++) {
            const offset = 2 * (180 * width + x)
            const dx = DataUtils.fromHalfFloat(values[offset]!) * width
            const dy = DataUtils.fromHalfFloat(values[offset + 1]!) * height
            error = Math.max(error, Math.abs(dx - expected), Math.abs(dy))
          }
          return error
        }
        const stationary = await sample(0, 0)
        const distance = warpOnly ? 2.5 : width / columns
        const pan = await sample((distance * 2 * (6 - 2.1 / 2)) / (width * view[0]!), -distance)
        return { stationary, pan }
      }
      const jitter = {
        physical: await checkMotion('physical', false),
        retro: await checkMotion('retro', false),
        retroWarp: await checkMotion('retro', true),
        paintedWarp: await checkMotion('painted', true),
      }
      return {
        jitter,
        figuresFaded,
        trail,
        exposed,
        api: owner.gpu.api,
        results,
        coverage: coverage(opaque, clear, faded, blended),
        table,
        shift,
        errors,
      }
    } finally {
      graph.controls.close()
    }
  })
