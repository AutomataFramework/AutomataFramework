import { visibilityKernel } from '../../src/visibility/cull/kernel.ts'
import { BufferGeometry, IndirectStorageBufferAttribute } from 'three/webgpu'
import { unpackOwner, type RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { projection } from '../../src/cameras/camera.ts'
import { place3D } from '../../src/surfaces/surfaces.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import type { Batch } from '../../src/geometry/batches.ts'

const width = 320,
  height = 180
const centre = { x: 0, y: 0, z: 0 }
const program = { pass: 'mesh' as const }

function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  return canvas.toDataURL().split(',')[1]!
}

const rectangle = (half: number, z: number, back = z) => [-half, -half, z, -6, half, half, back, 3]
const tile = (left: number, z: number, id: number) => [
  0.35,
  0,
  0,
  left,
  0,
  0.35,
  0,
  0,
  0,
  0,
  1,
  z,
  id === 2 ? 1 : 0.1,
  id === 3 ? 1 : 0.1,
  0.1,
  id,
]

async function probe(owner: RenderOwner) {
  const rows = [
    rectangle(0.001, -1),
    rectangle(0.06, -1),
    rectangle(0.17, -1),
    rectangle(0.1, -1, -0.05),
    rectangle(0.1, -1, 1),
    rectangle(0.1, 1),
    rectangle(0.05, -0.2),
  ]
  const data = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0, 64, 64, 2, 1, ...rows.flat()])
  const records = owner.buffer('boxes', 'storage', data, 4)
  const argumentsBuffer = new IndirectStorageBufferAttribute(new Uint32Array(rows.length * 5), 1)
  const levels = [32, 16, 8].map((size) => {
    const level = owner.texture('bounds', { width: size, height: size, format: 'rgba32float', use: ['read'] })
    const cells = new Float32Array(size * size * 4).fill(0.25)
    // One uncovered cell in the coarse footprint keeps that entire draw.
    if (size === 8) cells[4 * (4 * size + 4)] = 0
    level.write(cells)
    return level
  })
  const step = visibilityKernel(
    records.attribute,
    argumentsBuffer,
    levels.map((level) => level.texture),
  )
  try {
    owner.renderer.compute(step)
    return [...new Uint32Array(await owner.renderer.getArrayBufferAsync(argumentsBuffer))]
  } finally {
    step.dispose()
    argumentsBuffer.dispose()
    records.destroy()
    for (const level of levels) level.destroy()
  }
}

const render = (api: Api, secondary: boolean) =>
  withOwner(api, async (owner) => {
    const graph = graphView(owner, [], () => 0, [], undefined, secondary)
    const studio = createLook(modern),
      retro = createLook(vintage)
    const built = { meshes: [] }
    const state = await definitionOf(studio)!.load(owner, graph.controls, built)
    await definitionOf(retro)!.load(owner, graph.controls, built)
    const looks = [studio, retro]
    const selection = selectLook3D(looks, new Map(looks.map((look) => [look, state])), 'modern', undefined, owner.gpu)
    graph.sync(selection, 'medium')
    owner.renderer.frameAutoUpdate = false
    const points = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]
    const vertices = Float32Array.from(points.flatMap((point) => point.concat(0, 0, 0, 1, 0, 0, 1, 1, 1)))
    const geometry = { vertices, program }
    const batch = (): Batch => ({ geometry, shading: 'unlit', uniforms: new Float32Array(batchFloats) })
    const results: { name: string; png: string }[] = []
    const readings: {
      lighting: string
      step: string
      visibility: number
      commands: number[]
      direct: number[]
      visible: number[]
      lost: number
      differences: number
    }[] = []
    let buffer: IndirectStorageBufferAttribute | undefined
    const bind = BufferGeometry.prototype.setIndirect
    BufferGeometry.prototype.setIndirect = function (commands, offsets) {
      if (commands) buffer = commands
      return bind.call(this, commands, offsets)
    }

    async function draw(x: number, wallX = 0, parallel = false) {
      owner.renderer.updateFrame()
      const shot = {
        position3D: { ...centre, x, z: 5 },
        target3D: centre,
        ...(parallel && { projection: { type: 'orthographic' as const, height: 5 } }),
      }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      const wall = batch(),
        tiles = batch()
      const light = { sunDirection3D: shot.position3D, ambient: 1 }
      place3D(
        wall,
        { position3D: { x: wallX, y: 0, z: 2 }, scale3D: { x: 0.85, y: 1.1, z: 1 }, color: '#4176ae' },
        matrix,
        light,
        1,
      )
      place3D(tiles, { position3D: centre }, matrix, light, 2)
      tiles.instances = Float32Array.from([...tile(0, 0, 2), ...tile(-1.2, 1.5, 3), ...tile(20, 0, 4)])
      const solid = { background: [0, 0, 0, 1], program, draws: [wall, tiles] }
      buffer = undefined
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      const pixels = await graph.readScreen()
      const labels = unpackOwner(await owner.read(owner.targets.get('owner')))
      const commands = buffer ? [...new Uint32Array(await owner.renderer.getArrayBufferAsync(buffer))] : []
      const visibility = graph.trace().find((row) => row.node === 'visibility')?.passes ?? 0
      return { pixels, labels, commands, visibility }
    }

    async function inspect(lighting: 'physical' | 'retro' | 'painted') {
      const preset = lighting === 'physical' ? modern : vintage
      async function walk(gpuCulling: boolean) {
        const medium = { ...preset.passes.low, resolutionScale: 1, antiAliasing: 'off' as const, bloom: 0, gpuCulling }
        selection.setLook3D(preset.id)
        selection.setLook3D({ lighting, gridLines: 0, filters: [], passes: { ...preset.passes, medium } })
        if (secondary) return [await draw(0), await draw(0), await draw(4)]
        return [
          await draw(0),
          await draw(0),
          await draw(4),
          await draw(4),
          await draw(0),
          await draw(0, 2),
          await draw(0, 0, true),
        ]
      }
      const off = await walk(false),
        on = await walk(true)
      const steps = ['first', 'wall', 'reveal', 'around', 'return', 'moved', 'parallel']
      for (const [index, step] of steps.slice(0, off.length).entries()) {
        const direct = off[index]!,
          culled = on[index]!
        if (!secondary && (step === 'wall' || step === 'reveal')) {
          for (const [mode, shot] of [
            ['off', direct],
            ['cull', culled],
          ] as const)
            results.push({ name: lighting + '-' + step + '-' + mode, png: picture(shot.pixels) })
        }
        readings.push({
          lighting,
          step,
          commands: culled.commands,
          visibility: culled.visibility,
          direct: direct.commands,
          visible: [...new Set(direct.labels)],
          lost: direct.labels.filter((id, i) => id !== culled.labels[i]).length,
          differences: direct.pixels.filter((byte, i) => byte !== culled.pixels[i]).length,
        })
      }
    }
    try {
      graph.controls.resize(width, height)
      await inspect('physical')
      await inspect('retro')
      await inspect('painted')
      const indexed = !secondary && api === 'webgpu' ? await probe(owner) : []
      return { results, readings, indexed, api: owner.gpu.api }
    } finally {
      BufferGeometry.prototype.setIndirect = bind
      graph.controls.close()
    }
  })

export async function board(api: Api) {
  const main = await render(api, false)
  const secondary = await render(api, true)
  return { ...main, secondary: secondary.readings }
}
