import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { projection, focalLength3D } from '../../src/cameras/camera.ts'
import { place3D } from '../../src/surfaces/surfaces.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import { meshLevels } from '../../src/draw/load/levels.ts'

const width = 320,
  height = 180
const centre = { x: 0, y: 0, z: 0 }
const program = { pass: 'mesh' as const }
const radius = Math.SQRT2
const error = 0.01
const boundary = radius + error * focalLength3D(height)

// Identical silhouettes and contrasting vertex colours make every mask decision observable.
function tile(coarse: boolean) {
  const points = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, 0],
  ]
  const indices = coarse ? [0, 1, 2, 2, 3, 0] : [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]
  const tint = coarse ? [0.03, 0.45, 0.9] : [1, 0.21, 0.03]
  const vertices = Float32Array.from(indices.flatMap((i) => points[i]!.concat(0, 0, 0, 1, 0, 0, tint)))
  return { vertices, program }
}

function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  return canvas.toDataURL().split(',')[1]!
}
export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const graph = graphView(owner, [], () => 0)
    const studio = createLook(modern),
      retro = createLook(vintage)
    const built = { meshes: [] }
    const state = await definitionOf(studio)!.load(owner, graph.controls, built)
    await definitionOf(retro)!.load(owner, graph.controls, built)
    const looks = [studio, retro]
    const selection = selectLook3D(looks, new Map(looks.map((look) => [look, state])), 'modern', undefined, owner.gpu)
    graph.sync(selection, 'medium')
    owner.renderer.frameAutoUpdate = false
    const geometry = tile(false)
    meshLevels.set(geometry, {
      radius,
      levels: [
        { geometry, error: 0 },
        { geometry: tile(true), error },
      ],
    })
    const results: { name: string; png: string }[] = []
    const readings = []
    async function draw(z: number, name?: string) {
      owner.renderer.updateFrame()
      const shot = { position3D: { ...centre, z }, target3D: centre }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      const batch = { geometry, uniforms: new Float32Array(batchFloats) }
      place3D(batch, { position3D: centre }, matrix, { sunDirection3D: shot.position3D, ambient: 1 }, 1)
      const solid = { background: [0, 0, 0, 1], program, draws: [batch] }
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      const pixels = await owner.read(owner.targets.get('colour'))
      if (name) results.push({ name, png: picture(await graph.readScreen()) })
      const sample = []
      for (let y = 50; y < 130; y++)
        for (let x = 120; x < 200; x++) {
          const i = 4 * (y * width + x)
          sample.push(pixels[i]! - pixels[i + 2]!)
        }
      return sample
    }
    async function inspect(lighting: 'physical' | 'retro' | 'painted') {
      const preset = lighting === 'physical' ? modern : vintage
      const name = lighting + '-'
      function configure(detailLevels: boolean) {
        const medium = {
          ...preset.passes.low,
          resolutionScale: 1,
          antiAliasing: 'off' as const,
          bloom: 0,
          detailLevels,
        }
        selection.setLook3D(preset.id)
        selection.setLook3D({ lighting, gridLines: 0, filters: [], passes: { ...preset.passes, medium } })
      }
      configure(false)
      const off = await draw(boundary + 0.02, name + 'off')
      configure(true)
      const near = await draw(boundary - 0.02, name + 'near')
      let previous = near
      const differences = []
      const coverage = []
      for (const direction of [1, -1])
        for (let step = 1; step <= 8; step++) {
          const suffix = direction < 0 ? undefined : step === 4 ? 'mid-blend' : step === 8 ? 'far' : undefined
          // oxlint-disable-next-line no-await-in-loop -- advance one rendered frame per camera position.
          const pixels = await draw(boundary + direction * 0.002 * step, suffix && name + suffix)
          differences.push(pixels.filter((value, i) => Math.abs(value - previous[i]!) > 30).length / pixels.length)
          coverage.push(pixels.filter((value) => value > 30).length, pixels.filter((value) => value < -30).length)
          previous = pixels
        }
      return { lighting, off: Math.min(...off), near: Math.min(...near), coverage, differences }
    }
    try {
      graph.controls.resize(width, height)
      readings.push(await inspect('physical'), await inspect('retro'), await inspect('painted'))
      return { results, readings, api: owner.gpu.api }
    } finally {
      graph.controls.close()
    }
  })
