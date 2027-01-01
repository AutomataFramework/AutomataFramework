import { vec3 } from 'three/tsl'
import { widenSpecular } from '../../src/shaders/surface/specular/widen.ts'
import { bentSpecularVisibility } from '../../src/shaders/surface/specular/occlusion.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { lightOcclusion } from '../../../world-builder/src/light/occlusion.ts'
import { bakeSky } from '../../../world-builder/src/light/sky.ts'
import { focalLength3D, projection } from '../../src/cameras/camera.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { lantern } from '../../src/light/lamps.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { slab3D } from '../vintage/hall.ts'

const width = 240,
  height = 144,
  distance = 16

function corridor() {
  const wall = slab3D(-8.99, -4.99, -0.1, 17.98, 9.98, 0.1, 'iron', 1)
  wall.condition = 'pristine'
  for (let i = 0; i < wall.tangents.length; i += 3) wall.tangents[i] = 1
  const meshes = [
    wall,
    slab3D(-10, -6, 0, 1, 12, 9, 'stone', 2),
    slab3D(9, -6, 0, 1, 12, 9, 'stone', 3),
    slab3D(-10, -6, 0, 20, 1, 9, 'stone', 4),
  ]
  const baked = bakeSky({ meshes }, lightOcclusion({ meshes }))
  let offset = 0
  for (const mesh of meshes) {
    const end = offset + mesh.sky.length
    mesh.sky.set(baked.sky.subarray(offset, end))
    mesh.bentNormals.set(baked.bentNormals.subarray(offset * 2, end * 2))
    offset = end
  }
  const bytes = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < bytes.length / 4; i++) {
    const phase = (((i % 32) + Math.floor(i / 32)) * Math.PI) / 4
    bytes.set([128 + 92 * Math.sin(phase), 128 + 92 * Math.cos(phase), 214, 255], i * 4)
  }
  const iron = {
    ...stockMaterial('iron'),
    metallic: 0.94,
    roughness: 0.13,
    normalStrength: 1,
    repeat: [1, 1] as const,
    maps: { normal: 'ridges' },
  }
  const materials = { iron, stone: { ...stockMaterial('stone'), maps: {} } }
  return { meshes, surfaces: { materials, pictures: { ridges: { width: 32, height: 32, bytes } } } }
}

function statistics(frames: Uint8Array[]) {
  let sum = 0,
    variance = 0,
    channels = 0
  for (let y = 44; y < 100; y++)
    for (let x = 62; x < 178; x++)
      for (let channel = 0; channel < 3; channel++) {
        const index = 4 * (y * width + x) + channel
        const mean = frames.reduce((total, frame) => total + frame[index]!, 0) / frames.length
        sum += mean
        for (const frame of frames) variance += (frame[index]! - mean) ** 2
        channels++
      }
  return { mean: sum / channels, variance: variance / (channels * frames.length) }
}

async function picture(bytes: Uint8Array<ArrayBuffer>) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return { png: canvas.toDataURL().split(',')[1]!, presented: new Uint8Array(hash).toHex(), width, height }
}

export const board = (api: Api, preset: 'modern' | 'vintage') =>
  withOwner(api, async (owner) => {
    const samples = await evaluate(
      owner,
      'specular bounds',
      [
        [0, 1, 0, 0.2],
        [1, 0, 0, 0.2],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 1, 0, 1],
        [1, 0, 0, 1],
      ],
      3,
      (given) => {
        const sample = given(0)
        return [
          widenSpecular(sample.w, sample.xyz),
          bentSpecularVisibility(vec3(1, 0, 1), sample.xyz, sample.w),
          bentSpecularVisibility(vec3(0.25, 0, 1), sample.xyz, sample.w),
        ]
      },
    )
    const start = preset === 'modern' ? modern : vintage
    const lamps = [lantern({ x: 0, y: 2, z: 5 }, 'none', 5800, 14)]
    const look = createLook(start, { lamps, time: () => 0 })
    const graph = graphView(owner, [], () => 0)
    const state = await definitionOf(look)!.load(owner, graph.controls, corridor())
    const selection = selectLook3D([look], new Map([[look, state]]), preset, undefined, owner.gpu)
    selection.frame('medium', false)
    graph.sync(selection, 'medium')
    try {
      graph.controls.resize(width, height)
      const capture = async (specularAntiAliasing: boolean, specularOcclusion: boolean) => {
        const medium = {
          ...start.passes.medium,
          antiAliasing: 'off' as const,
          bloom: 0,
          exposure: 'off' as const,
          sunShadow: 'off' as const,
          specularAntiAliasing,
          specularOcclusion,
        }
        selection.setLook3D({ gridLines: 0, passes: { ...start.passes, medium } })
        const frames = []
        for (let index = 0; index < 8; index++) {
          const x = ((index / 8) * distance) / focalLength3D(height)
          const shot = { position3D: { x, y: 0, z: distance }, target3D: { x, y: 0, z: 0 } }
          const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
          const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
          graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          // oxlint-disable-next-line no-await-in-loop -- read each position before moving the camera.
          frames.push(new Uint8Array(await graph.readScreen()))
        }
        return { ...statistics(frames), frames: await Promise.all(frames.map(picture)) }
      }
      return {
        api: owner.gpu.api,
        samples,
        off: await capture(false, false),
        on: await capture(true, false),
        occluded: await capture(true, true),
      }
    } finally {
      graph.controls.close()
    }
  })
