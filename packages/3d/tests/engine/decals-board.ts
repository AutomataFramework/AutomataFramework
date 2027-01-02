import { assetDigest } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { addDecal3D, clearDecals3D } from '../../src/decals/pool.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { calibrationSphere } from '../fixtures/calibration/sphere.ts'

const width = 320,
  height = 200
const origin = { x: 0, y: 0, z: 0 }
const camera = { position3D: { ...origin, z: 3.8 }, target3D: origin }
const matrix = projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
const mark = {
  position3D: { ...origin, z: 0.92 },
  normal3D: { ...origin, z: 1 },
  turn: 45,
  size: 0.7,
  material: 'paint',
}
const stone = { ...stockMaterial('stone'), maps: {} }
const surfaces = { materials: { stone, paint: { ...stone, linearColour: [1, 0.1, 0.02] as const } }, pictures: {} }

export const board = (api: Api, lighting: 'physical' | 'retro' | 'painted') =>
  withOwner(api, async (owner) => {
    let time = 0
    const graph = graphView(owner, [], () => time)
    const preset = lighting === 'physical' ? modern : vintage
    const look = createLook(preset, { time: () => 0 })
    const built = { meshes: [calibrationSphere(origin, 0.92, 'stone', 1)], surfaces }
    const state = await definitionOf(look)!.load(owner, graph.controls, built)
    const selection = selectLook3D([look], new Map([[look, state]]), look.name, undefined, owner.gpu)
    function configure(decals: number, gridLines = 0) {
      const ultra = {
        ...preset.passes.low,
        decals,
        ...(gridLines && { lineDistance: { near: 1, far: 3, farScale: 0.5 } }),
        resolutionScale: 1,
        antiAliasing: 'off' as const,
        bloom: 0,
      }
      selection.setLook3D({ lighting, gridLines, filters: [], passes: { ...preset.passes, ultra } })
      selection.frame('ultra', false)
      graph.sync(selection, 'ultra')
      graph.controls.resize(width, height)
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    async function capture() {
      const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
      graph.draw({ solid, projection: matrix, faded: [] }, camera, { postSolid() {}, beforePresent() {} })
      const bytes = new Uint8ClampedArray(await graph.readScreen())
      canvas.getContext('2d')!.putImageData(new ImageData(bytes, width, height), 0, 0)
      return {
        green: bytes[((height / 2) * width + width / 2) * 4 + 1]!,
        red: bytes[((height / 2) * width + width / 2) * 4]!,
        presented: assetDigest(new Uint8Array(bytes.buffer)),
        png: canvas.toDataURL().split(',')[1]!,
      }
    }
    const blocks: number[] = []
    if (api === 'webgl2') {
      const gl = owner.renderer.getContext() as unknown as WebGL2RenderingContext
      const draw = gl.drawElementsInstanced.bind(gl)
      gl.drawElementsInstanced = (mode, count, type, offset, instances) => {
        if (instances === 2) {
          const program = gl.getParameter(gl.CURRENT_PROGRAM)
          const length = gl.getProgramParameter(program, gl.ACTIVE_UNIFORM_BLOCKS)
          for (let index = 0; index < length; index++)
            blocks.push(gl.getActiveUniformBlockParameter(program, index, gl.UNIFORM_BLOCK_DATA_SIZE))
        }
        draw(mode, count, type, offset, instances)
      }
    }
    configure(0)
    const off = await capture()
    addDecal3D(owner, mark)
    const disabled = await capture()
    configure(1024)
    const empty = await capture()
    addDecal3D(owner, { ...mark, position3D: origin })
    const hidden = await capture()
    addDecal3D(owner, { ...mark, life: 1 })
    const visible = await capture()
    const repeat = await capture()
    time = 1000
    const expired = await capture()
    addDecal3D(owner, mark)
    const permanent = await capture()
    clearDecals3D(owner)
    const cleared = await capture()
    addDecal3D(owner, { ...mark, position3D: { ...origin, z: 1.6 } })
    const detached = await capture()
    clearDecals3D(owner)
    addDecal3D(owner, mark)
    const capacity = lighting === 'physical' ? 1024 : 16
    const outside = { ...mark, position3D: { ...origin, x: 100 } }
    for (let index = 1; index < capacity; index++) addDecal3D(owner, outside)
    const full = await capture()
    addDecal3D(owner, outside)
    const wrapped = await capture()
    let scaled
    if (lighting === 'retro') {
      let lines = 0
      graph.tail.push({
        name: 'measure',
        reads: [],
        writes: [],
        build: () => ({}),
        update(frame) {
          lines = frame.lines
        },
      })
      configure(3, 100)
      clearDecals3D(owner)
      const background = await capture()
      for (let index = 0; index < 3; index++) addDecal3D(owner, outside)
      addDecal3D(owner, mark)
      const centre = await capture()
      scaled = { lines, background: background.red, centre: centre.red, target: owner.targets.height }
    }
    graph.controls.close()
    await owner.destroy()
    return {
      renderer: owner.gpu.api,
      width,
      height,
      blocks,
      scaled,
      frames: { detached, full, wrapped, off, disabled, empty, hidden, visible, repeat, expired, permanent, cleared },
      released: owner.bytes(),
    }
  })
