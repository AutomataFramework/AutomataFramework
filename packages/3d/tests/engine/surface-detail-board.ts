import { float, screenCoordinate, vec3, vec4 } from 'three/tsl'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { focalLength3D, projection } from '../../src/cameras/camera.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import type { Material } from '../../src/materials/material.ts'
import { detailBlend } from '../../src/shaders/surface/detail/detail.ts'
import { parallaxOffset, parallaxSteps } from '../../src/shaders/surface/detail/parallax.ts'
import { brokenTiling } from '../../src/shaders/surface/detail/tiling.ts'
import { triplanar } from '../../src/shaders/surface/detail/triplanar.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { slab3D } from '../vintage/hall.ts'

const width = 256,
  height = 160
const centre = { x: 0, y: 0, z: 0 }
const surface: Material = {
  ...stockMaterial('stone'),
  linearColour: [0.65, 0.65, 0.65],
  tintMask: false,
  normalStrength: 0,
  maps: { colour: 'tiles' },
  repeat: [1, 1],
}
delete surface.projection
delete surface.tiling

function texture(pixel: (x: number, y: number) => number) {
  const bytes = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < 32 * 32; i++) {
    const tone = pixel(i % 32, Math.floor(i / 32))
    bytes.set([tone, tone, tone, 255], i * 4)
  }
  return { width: 32, height: 32, bytes }
}

const pictures = {
  tiles: texture((x, y) => (x < 3 || y < 3 ? 35 : x + 2 * y < 42 ? 222 : 118)),
  relief: texture((x, y) => (x < 5 || y < 5 ? 0 : 150)),
  grain: texture((x, y) => (x < 16 === y < 16 ? 24 : 248)),
}

function wall(curved: boolean, collapse: boolean) {
  const mesh = slab3D(-40, -40, -0.2, 80, 80, 0.2, 'stone', 1)
  mesh.condition = 'pristine'
  for (let i = 0; i < mesh.tangents.length; i += 3) mesh.tangents[i] = 1
  if (!curved) return [mesh]
  const faces = Array.from({ length: 16 }, (_, index) => {
    const panel = slab3D(-0.5, -4, -0.1, 1, 8, 0.1, 'stone', index + 2)
    panel.condition = 'pristine'
    for (let i = 0; i < panel.positions.length; i += 3) {
      const angle = ((index + panel.positions[i]! - 7.5) * Math.PI) / 16
      const radius = 1.8 + panel.positions[i + 2]!
      const x = Math.sin(angle),
        z = Math.cos(angle)
      panel.positions[i] = radius * x
      panel.positions[i + 2] = radius * z
      panel.normals.set([x, 0, z], i)
      panel.tangents.set([z, 0, -x], i)
    }
    return panel
  })
  if (collapse) for (const face of faces) face.uv.fill(0)
  return [mesh, ...faces]
}

const grain = (footprint: number) =>
  detailBlend(vec3(1), vec3(1), vec3(screenCoordinate.xy.mul(footprint), 0), float(1)).r

export type Lighting = 'physical' | 'retro' | 'painted'

export const board = (api: Api, lighting: Lighting) =>
  withOwner(api, async (owner) => {
    const probes = await evaluate(
      owner,
      'surface bounds',
      [
        [1, 0, 0, 0.2],
        [0, 0, 0, 0],
        [-1, 0.5, 0, 0.2],
        [1, 0, 0, 0.2],
        [1, 0, 0, 0],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
      ],
      11,
      (given) => {
        const value = given(0)
        const offset = (steps: number) => parallaxOffset(value.xyz, value.w, float(steps), () => float(0.5))
        const plane = triplanar(vec3(2, 3, 4), value.xyz, (at) => vec4(at, 1, 1))
        const tile = brokenTiling(value.xy, (at) => vec4(at.fract(), 0, 1))
        const stride = parallaxSteps(value.xyz, value.w, float(0))
        return [
          offset(8).x,
          offset(0).x,
          plane.a,
          tile.x,
          tile.y,
          plane.x,
          plane.y,
          stride.x,
          grain(0.125),
          grain(0.34375),
          grain(0.5),
        ]
      },
    )
    const preset = lighting === 'physical' ? modern : vintage
    async function draw(material: Material, pixels = 32, curved = false, collapse = false) {
      const graph = graphView(owner, [], () => 0)
      const look = createLook(preset, { time: () => 0 })
      const built = { meshes: wall(curved, collapse), surfaces: { materials: { stone: material }, pictures } }
      const state = await definitionOf(look)!.load(owner, graph.controls, built)
      const selection = selectLook3D([look], new Map([[look, state]]), preset.id, undefined, owner.gpu)
      const medium = { ...preset.passes.low, resolutionScale: 1, antiAliasing: 'off' as const, bloom: 0 }
      selection.setLook3D({ lighting, gridLines: 0, filters: [], passes: { ...preset.passes, medium } })
      graph.sync(selection, 'medium')
      try {
        graph.controls.resize(width, height)
        const shot = { position3D: { ...centre, z: focalLength3D(height) / pixels }, target3D: centre }
        const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
        const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        return new Uint8Array(await graph.readScreen())
      } finally {
        graph.controls.close()
      }
    }
    const off = await draw(surface)
    const fine = { ...surface, maps: { ...surface.maps, detail: 'grain' }, detailSize: 0.25 }
    const projected = { ...surface, projection: 'triplanar' as const }
    const frames = {
      off,
      defaults: await draw({ ...surface, projection: 'uv', tiling: 'plain' }),
      parallax: await draw({
        ...surface,
        maps: { ...surface.maps, height: 'relief' },
        parallax: { scale: 0.25, steps: 16 },
      }),
      detail: await draw(fine),
      far: await draw(surface, 6),
      faded: await draw(fine, 6),
      stretched: await draw(surface, 32, true, true),
      triplanar: await draw(projected, 32, true, true),
      restored: await draw(projected, 32, true),
      broken: await draw({ ...surface, tiling: 'broken' }),
    }
    const results = await Promise.all(
      Object.entries(frames).map(async ([name, bytes]) => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
        const hash = await crypto.subtle.digest('SHA-256', bytes)
        let difference = 0,
          period = 0
        const reference = name === 'triplanar' ? frames.stretched : off
        for (let y = 16; y < height - 16; y++)
          for (let x = 32; x < width - 32; x++) {
            const i = (y * width + x) * 4
            difference += Math.abs(bytes[i]! - reference[i]!)
            period += Math.abs(bytes[i]! - bytes[i + 32 * 4]!)
          }
        const count = (height - 32) * (width - 64)
        return {
          name,
          difference: difference / count,
          period: period / count,
          png: canvas.toDataURL().split(',')[1]!,
          presented: new Uint8Array(hash).toHex(),
        }
      }),
    )
    return { renderer: owner.gpu.api, width, height, results, probes }
  })
