import { clothFrame } from '../../lib/cloth.ts'
import { vintageLightLength, vintageLightRows } from '../../../src/shaders/vintage/light/layout.ts'
import { figureRows } from '../../../src/shaders/shared/layout.ts'
import { splatPixel } from '../../../src/shaders/splat/constants.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { vintageMesh } from '../../../src/shaders/vintage/figures/figure.ts'
import { vintageSplat } from '../../../src/shaders/vintage/figures/splat.ts'
import { modernMesh } from '../../../src/shaders/modern/figures/figure.ts'
import { modernSplat } from '../../../src/shaders/modern/figures/splat.ts'
import { picture as fixturePicture } from '../shaders/modern-fixture.ts'
import { bindings, lamps } from '../shaders/modern-draw.ts'
import { createSimulationHost } from '@automataframework/core'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { boneRows, camera, drawBox, drawModel } from '../../../src/index.ts'
import { compose, projection as sceneProjection } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { meshSurface3D } from '../../../src/surfaces/mesh.ts'
import { attributes3D } from '../../../src/surfaces/skin.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { rasterBackend3D } from '../../lib/reference-backend.ts'
import { figurePass } from '../../lib/figure-pass.ts'
import { compare } from '../../lib/fixture.ts'
import { mixed } from '../splat-surface/fixture.ts'

const width = 320,
  height = 180
const origin = { x: 0, y: 0, z: 0 }
type Draw = ReturnType<typeof figurePass>
type Fixture = { draw: Draw; hardware: boolean; lighting: ReturnType<typeof looks> }

async function robot({ draw, hardware, lighting }: Fixture, bytes: string) {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const cpu = rasterBackend3D(hardware)
  cpu.resize(width, height)
  const frame = drawing3D(renderer, cpu)
  const manifest = mixed('splat')
  await frame.load({ manifest, read: async () => new Blob([Uint8Array.fromBase64(bytes)]) })
  async function pose(z: number, angle: number) {
    frame.begin()
    camera(renderer, { position3D: { ...origin, z: 5 }, target3D: origin, near: 1, far: 10 })
    drawBox(renderer, {
      position3D: { x: -0.7, y: -0.4, z },
      scale3D: { x: 2, y: 2, z: 0.4 },
      owner: 41,
      color: '#a35426',
    })
    drawModel(renderer, 'statue', {
      position3D: { ...origin, x: 0.3 },
      rotation3D: { ...origin, y: Math.sin(angle / 2), w: Math.cos(angle / 2) },
      owner: 82,
    })
    const projection = sceneProjection(frame.drawing.shot, manifest.size, {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
    })
    const { solid } = frame.list(projection, () => {})
    cpu.drawSurfaces(solid)
    const picture = await draw(solid)
    const points = solid.draws.find(({ geometry }) => geometry.program?.pass === 'splat')!
    async function visible(look: typeof lighting.vintage) {
      const result = await draw({ ...solid, look })
      return result.owner.filter((id) => id === 82).length
    }
    return {
      vintage: await visible(lighting.vintage),
      modern: await visible(lighting.modern),
      count: points.geometry.vertices.length / 16,
      errors: compare(picture, await cpu.readTargets()),
      visible: picture.owner.filter((id) => id === 82).length,
      box: picture.owner.includes(41),
    }
  }
  return { behind: await pose(1, 0), front: await pose(-1, 0), through: await pose(-0.23, 0.7) }
}

function looks(owner: RenderOwner) {
  const { film, shadows, sky, grid } = bindings(owner)
  const environment = fixturePicture(owner, 'environment', Array.from({ length: 16 }, () => [64, 80, 96, 255]).flat())
  const lights = new Float32Array(vintageLightLength * 4)
  lights[vintageLightRows.sunTintAmbient.w] = 1
  const identity = compose(origin)
  function data(transform: Float32Array, rows: number) {
    const draw = new Float32Array(rows * 4)
    draw.set(transform)
    draw.set(identity.subarray(0, 12), 16)
    draw.set([1, 1, 1, 1], 32)
    draw.set([1, 1, 1, 1], 40)
    draw[figureRows.surface.w] = 1
    draw.set([1, splatPixel(width), splatPixel(height), 0.1], figureRows.splat.x)
    draw.set(identity, 80)
    return draw
  }
  type Look = NonNullable<Parameters<Draw>[0]['look']>
  const vintage: Look = {
    mesh: vintageMesh,
    splat: vintageSplat,
    inputs: (_, transform) => ({ draw: data(transform, 24), lights, shadow: shadows, environment }),
  }
  const modern: Look = {
    mesh: modernMesh,
    splat: modernSplat,
    inputs: (_, transform) => ({ draw: data(transform, 32), film, lights: lamps(4), shadows, sky, grid }),
  }
  return { vintage, modern }
}

async function dressed({ draw, hardware, lighting }: Fixture) {
  const cpu = rasterBackend3D(hardware)
  cpu.resize(width, height)
  const surface = meshSurface3D(cpu)
  const identity = compose(origin)
  const points = new Float32Array([-0.16, -0.21, 0.5, 0, 0, 1, 0.16, -0.21, 0.5, 0, 0, 1, 0, 0.22, 0.5, 0, 0, 1])
  const skin = attributes3D({ joints: Array(12).fill(0), weights: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] })
  const geometry = { ...surface.prepare(points), skin }
  const attributes = new Float32Array([
    0, 1, 2, 3, 1, 0, 0, 0, 1, 0, 2, 3, 0.75, 0.25, 0, 0, 3, 2, 1, 0, 0.4, 0.3, 0.2, 0.1,
  ])
  const bind = clothFrame(geometry, attributes)
  const draws = Array.from({ length: 12 }, (_, index) => {
    const position = { x: ((index % 4) - 1.5) / 2, y: (Math.floor(index / 4) - 1) * 0.64, z: 0 }
    const offsets = new Float32Array([0, 0, 0, 0, 0, 0.09, 0, 0, 0.12, 0, 0, 0, index % 2 ? 0.15 : -0.15, 0, -0.3, 0])
    const joints = boneRows([0], [...compose(position)])
    bind(joints, offsets)
    const batch = { geometry, uniforms: new Float32Array(40), joints, offsets }
    surface.draw(
      batch,
      { position3D: origin, owner: 513 + index },
      identity,
      { ambient: 1, sunDirection3D: { ...origin, z: 1 } },
      1,
    )
    return batch
  })
  const background = [0, 0, 0, 1]
  const expected = draws.map(({ uniforms, joints, offsets }) => {
    const vertices = geometry.vertices.slice()
    for (let vertex = 0; vertex < 3; vertex++) {
      for (let axis = 0; axis < 3; axis++) {
        let value = points[vertex * 6 + axis]! + joints[axis * 4 + 3]!
        for (let slot = vertex * 8; slot < vertex * 8 + 4; slot++)
          value += offsets[attributes[slot]! * 4 + axis]! * attributes[slot + 4]!
        vertices[vertex * 11 + axis] = value
      }
    }
    return { geometry: { vertices }, uniforms }
  })
  cpu.drawSurfaces({ background, program: surface.program, draws: expected })
  const picture = await draw({ background, draws })
  const reference = await cpu.readTargets()
  const { vintage, modern } = lighting
  async function placement(look: typeof vintage) {
    const actual = await draw({ background, draws, look })
    const { owner: labels, depth } = compare(actual, reference)
    return { labels, depth }
  }
  return {
    errors: compare(picture, reference),
    owners: [...new Set(picture.owner)].toSorted(),
    vintage: await placement(vintage),
    modern: await placement(modern),
  }
}

export function sharedFigures(api: Api, bytes: string, renderer: string) {
  return withOwner(api, async (owner) => {
    const name = owner.gpu.api === 'webgl2' ? renderer : owner.gpu.name
    const hardware = !name.toLowerCase().includes('swiftshader')
    const fixture = { draw: figurePass(owner, width, height), hardware, lighting: looks(owner) }
    return {
      backend: owner.gpu.api,
      robot: await robot(fixture, bytes),
      dressed: await dressed(fixture),
    }
  })
}
