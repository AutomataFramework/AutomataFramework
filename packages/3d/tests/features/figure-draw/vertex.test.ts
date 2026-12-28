import { clamp, smoothStep } from '@automataframework/core'
import { cutoutCard } from '../../../src/shaders/figure-surface/cards.ts'
import { expect, test } from 'bun:test'
import { programGeometry, shaderInput, type ShaderSource } from '@automataframework/core/render'
import { Mesh, NodeMaterial, PerspectiveCamera, Scene, WebGPURenderer, type BufferGeometry } from 'three/webgpu'
import { bend } from '../../../../../tests/fixtures/external-extension/bend.ts'
import type { Geometry } from '../../../src/geometry/batches.ts'
import { bufferKey, liveBuffers } from '../../../src/figure-draw/parts/buffers.ts'
import { visibility } from '../../../src/figure-draw/parts/mask.ts'
import { geometryFor } from '../../../src/figure-draw/render/geometry.ts'
import { plainMesh } from '../../../src/shaders/plain/mesh.ts'
import { plainSplat } from '../../../src/shaders/plain/splat.ts'
import { modernMesh } from '../../../src/shaders/modern/figures/figure.ts'
import { modernSplat } from '../../../src/shaders/modern/figures/splat.ts'
import { vintageMesh } from '../../../src/shaders/vintage/figures/figure.ts'
import { vintageSplat } from '../../../src/shaders/vintage/figures/splat.ts'
import { maskPoint } from '../../../src/shaders/shared/mask.ts'
import { withSurface } from '../../../src/shaders/figure-surface/overlays.ts'
import { withSteps } from '../../../src/shaders/shared/deform/point.ts'

function offline(forceWebGL: boolean) {
  const renderer = new WebGPURenderer({ forceWebGL, canvas: { width: 320, height: 180 } as HTMLCanvasElement })
  Object.assign(renderer, { _bindings: undefined })
  Object.assign(renderer.backend, { renderer, extensions: new Set() })
  return renderer
}

// Three groups interleaved attributes and resolves each GPUVertexFormat here, before device creation.
function checkLayout(attributes: object[]) {
  const { attributeUtils } = gpu.backend as unknown as {
    attributeUtils: {
      getVertexBufferLayout(draw: {
        getAttributes(): object[]
      }): { arrayStride: number; attributes: { format: string }[] }[]
    }
  }
  for (const attribute of attributes) {
    const { array, itemSize } = attribute as { array: ArrayLike<number>; itemSize: number }
    expect(array instanceof Uint8Array && itemSize === 1).toBe(false)
  }
  const buffers = attributeUtils.getVertexBufferLayout({ getAttributes: () => attributes })
  expect(buffers.length).toBeLessThanOrEqual(8)
  for (const buffer of buffers) {
    expect(buffer.arrayStride % 4).toBe(0)
    for (const { format } of buffer.attributes) expect(format).toMatch(/^(float|uint)32(x[234])?$/)
  }
}

const gpu = offline(false)
function shaders(renderer: WebGPURenderer, geometry: BufferGeometry, source: ShaderSource, features: string[]) {
  const parameters = { lights: 4 }
  const inputs = new Map(source.inputs.map((input) => [input.name, shaderInput(input, parameters).node]))
  const result = source.build({
    choice: { features, parameters },
    globals() {
      throw Error('Unexpected global')
    },
    input: (name) => inputs.get(name)!,
  })
  const material = new NodeMaterial()
  material.vertexNode = result.position!
  material.fragmentNode = result.colour
  const backend = renderer.backend as unknown as {
    createNodeBuilder(
      mesh: Mesh,
      renderer: WebGPURenderer,
    ): {
      scene: Scene
      camera: PerspectiveCamera
      build(): void
      attributes: { name: string }[]
      vertexShader: string
      fragmentShader: string
    }
  }
  const builder = backend.createNodeBuilder(new Mesh(geometry, material), renderer)
  builder.scene = new Scene()
  builder.camera = new PerspectiveCamera()
  builder.build()
  checkLayout(builder.attributes.map(({ name }) => geometry.getAttribute(name)))
  expect(builder.fragmentShader).toContain('main')
  if (source.name.endsWith(' cutout card')) expect(builder.fragmentShader).toContain('discard')
  return { vertex: builder.vertexShader, fragment: builder.fragmentShader }
}
function compile(...args: Parameters<typeof shaders>) {
  return shaders(...args).vertex
}

function masked(splat: boolean, regions = true): Geometry {
  const source: Geometry = {
    live: {},
    program: { pass: splat ? 'splat' : 'mesh' },
    vertices: new Float32Array(3 * (splat ? 16 : 11)),
    ...(regions && { regions: Uint8Array.of(7, 8, 9) }),
  }
  visibility.set(source, { bytes: Uint8Array.of(1, 0, 1), discard: !splat })
  return source
}

test('masked figure buffers fit WebGPU before and after capacity reuse', () => {
  for (const splat of [true, false])
    for (const regions of [true, false]) {
      const source = masked(splat, regions)
      bufferKey.set(source, {})
      const live = liveBuffers()
      const build = () => geometryFor(source, splat, true)
      const held = () => live(source, build, () => {})!
      const first = held()
      source.vertices = source.vertices.slice()
      source.vertices[0] = 2
      visibility.get(source)!.bytes[0] = 0
      expect(held()).toBe(first)
      for (const geometry of [build(), first]) {
        expect(geometry.getAttribute(splat ? 'centre' : 'position').getX(0)).toBe(2)
        expect(geometry.getAttribute('visiblePoint').getX(0)).toBe(0)
        expect(geometry.getAttribute('visiblePoint').getX(2)).toBe(1)
        if (regions) expect(geometry.getAttribute('ownerRegion').getX(1)).toBeCloseTo(8 / 255)
        checkLayout(Object.values(geometry.attributes))
      }
    }
})

for (const gl of [false, true])
  test((gl ? 'GLSL' : 'WGSL') + ' builds masked and bent figures in every look', () => {
    const renderer = gl ? offline(true) : gpu
    for (const splat of [true, false]) {
      const geometry = geometryFor(masked(splat), splat, true)
      const rows = programGeometry('skinnedSplat')
      for (const name of Object.keys(rows.attributes))
        if (name !== 'position' && name !== 'order') rows.deleteAttribute(name)
      for (const source of splat ? [plainSplat, vintageSplat, modernSplat] : [plainMesh, vintageMesh, modernMesh]) {
        const features = source.features.includes('SKINNED') ? ['SKINNED'] : []
        for (const shader of [source, withSteps(source, [bend], bend.id)]) {
          const maskedShader = maskPoint(shader, splat ? 'clip' : 'discard')
          const code = compile(renderer, geometry, maskedShader, features)
          expect(code).toContain(gl ? 'float visiblePoint' : 'visiblePoint : f32')
          if (!splat) continue
          const variants = [
            code,
            compile(renderer, geometry, shader, features),
            compile(renderer, rows, shader, [...features, 'ROWS']),
            compile(renderer, rows, shader, [...features, 'ROWS', 'SORTED']),
          ]
          if (source === plainSplat) variants.push(compile(renderer, geometry, maskedShader, [...features, 'FADED']))
          for (const vertex of variants) {
            expect(vertex).toMatch(/cross\([\s\S]*0\.0, 0\.0, 1\.0[\s\S]*normalize\(/)
            if (shader !== source) expect(vertex.match(/normalize\(/g)!.length).toBeGreaterThanOrEqual(3)
          }
        }
      }
    }
  })

for (const gl of [false, true])
  test((gl ? 'GLSL' : 'WGSL') + ' builds four overlays and tears with skin, masks, cloth and deformation', () => {
    const renderer = gl ? offline(true) : gpu
    for (const splat of [false, true]) {
      const geometry = geometryFor(masked(splat), splat, true)
      checkLayout(Object.values(geometry.attributes))
      const rows = programGeometry('skinnedSplat')
      for (const name of Object.keys(rows.attributes))
        if (name !== 'position' && name !== 'order') rows.deleteAttribute(name)
      for (const source of splat ? [plainSplat, vintageSplat, modernSplat] : [plainMesh, vintageMesh, modernMesh]) {
        const features = source.features.includes('SKINNED') ? ['SKINNED', 'CLOTH'] : []
        const disabled = withSurface(source, { splat, atlas: true, paint: [], wear: [], covered: false })
        expect(disabled).toBe(source)
        expect(shaders(renderer, geometry, disabled, features)).toEqual(shaders(renderer, geometry, source, features))
        const active = withSurface(source, { splat, atlas: true, paint: [0, 1, 2, 3], wear: [2], covered: false })
        const variant = withSteps(maskPoint(active, splat ? 'clip' : 'discard'), [bend], bend.id)
        const result = shaders(renderer, geometry, variant, features)
        expect(result.fragment).toContain('discard')
        expect(result.vertex).toContain('visiblePoint')
        if (source === vintageMesh || source === vintageSplat)
          expect(shaders(renderer, geometry, variant, [...features, 'ORTHOGRAPHIC']).fragment).toContain('discard')
        if (source.features.includes('DEPTH_ONLY'))
          expect(shaders(renderer, geometry, variant, ['DEPTH_ONLY']).fragment).toContain('discard')
        if (!splat) continue
        for (const order of [['ROWS'], ['ROWS', 'SORTED']]) {
          const bent = withSteps(active, [bend], bend.id)
          const indexed = shaders(renderer, rows, bent, [...features, ...order])
          expect(indexed.fragment).toContain('discard')
        }
        const external = withSurface(source, { splat, atlas: false, paint: [0, 2], wear: [], covered: false })
        expect(external.inputs.filter(({ name }) => name.startsWith('overlay')).map(({ name }) => name)).toEqual([
          'overlayRows',
        ])
        shaders(renderer, geometry, external, features)
      }
    }
  })

for (const gl of [false, true])
  test((gl ? 'GLSL' : 'WGSL') + ' fades late figure cards in the vertex stage and cuts solid hair in shadows', () => {
    const renderer = gl ? offline(true) : gpu
    const geometry = geometryFor(masked(false), false, true)
    for (const source of [vintageMesh, modernMesh]) {
      const solid = cutoutCard(source)
      for (const features of [[], ['DEPTH_ONLY']]) compile(renderer, geometry, solid, features)
      for (const projection of [[], ['ORTHOGRAPHIC']])
        for (const lighting of [[], ['UNLIT']])
          for (const extra of source === modernMesh ? [[], ['HDR'], ['DEBAND']] : [[]]) {
            const features = ['LATE', ...projection, ...lighting, ...extra]
            const base = compile(renderer, geometry, source, features)
            const card = compile(renderer, geometry, source, [...features, 'CARD'])
            expect(card).not.toBe(base)
            const fade = card.match(/smoothstep\(\s*(0\.08\d*),\s*(0\.3\d*),\s*abs\(\s*dot\(/)
            expect(fade).toBeTruthy()
            const low = Number(fade![1]),
              high = Number(fade![2])
            const alpha = (cosine: number) => smoothStep(clamp((Math.abs(cosine) - low) / (high - low)))
            expect(alpha(0.1)).toBeLessThan(0.05)
            expect(alpha(-0.09)).toBeLessThan(0.05)
            expect(alpha(1)).toBe(1)
            expect(alpha(-1)).toBe(1)
          }
    }
  })
