import { slab3D } from '../vintage/hall.ts'
import type { PassSettings } from '../../src/appearance/types.ts'
import { vec3, vec4, float } from 'three/tsl'
import { filterSpan } from '../../src/shadows/soft/filter.ts'
import { capsuleVisibility } from '../../src/shadows/capsule/visibility.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { place3D } from '../../src/surfaces/surfaces.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import { boneRows } from '../../src/geometry/rows.ts'

const width = 480,
  height = 320
const sun = { direction3D: { x: -0.55, y: 1, z: -0.25 }, colour: [1, 0.94, 0.83] as const, strength: 0.65 }

function actor(matrix: Float32Array<ArrayBuffer>) {
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  const joints = boneRows([0, 1, 2], [...identity, ...identity, ...identity])
  const skeleton = {
    joints: [0.12, 1.14, 1.14].map((y, index) => {
      const bind = new Float32Array(identity)
      bind[13] = y
      bind[14] = 1.1
      return { parent: index - 1, bind }
    }),
  }
  const shape = slab3D(-0.1, 0.12, 1, 0.2, 1.02, 0.2, 'slate', 9)
  const vertices = Float32Array.from(
    Array.from({ length: shape.positions.length / 3 }, (_, i) => [
      ...shape.positions.slice(i * 3, i * 3 + 3),
      ...shape.normals.slice(i * 3, i * 3 + 3),
      0,
      0,
      0.8,
      0.3,
      0.12,
    ]).flat(),
  )
  const batch = {
    figure: 'walker',
    layer: 0,
    layerMask: 1,
    joints,
    skeleton,
    geometry: { program: { pass: 'mesh' as const }, vertices },
    uniforms: new Float32Array(batchFloats),
  }
  place3D(batch, { position3D: { x: 0, y: 0, z: 0 } }, matrix, { sunDirection3D: sun.direction3D, ambient: 1 }, 9)
  return batch
}

async function picture(pixels: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0)
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(pixels))
  return {
    width,
    height,
    png: canvas.toDataURL().split(',')[1]!,
    presented: Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join(''),
  }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    let open = false
    const built = {
      meshes: [
        slab3D(-6, -0.2, -5, 12, 0.2, 10, 'stone', 1),
        slab3D(-2, 0.06, -0.6, 0.85, 0.12, 0.85, 'slate', 2),
        slab3D(0.5, 1.65, -0.6, 0.85, 0.12, 0.85, 'slate', 3),
      ],
      opacity: (id: number) => (open && id === 2 ? 0 : 1),
    }
    const graph = graphView(owner, [], () => 0)
    const options = { time: () => 0, sun }
    const grid = createLook(vintage, options),
      studio = createLook(modern, options)
    const state = await definitionOf(grid)!.load(owner, graph.controls, built)
    await definitionOf(studio)!.load(owner, graph.controls, built)
    const looks = [grid, studio]
    const selection = selectLook3D(looks, new Map(looks.map((look) => [look, state])), 'vintage', undefined, owner.gpu)
    selection.frame('high', false)
    graph.sync(selection, 'high')
    const samples = await evaluate(
      owner,
      'sun visibility cases',
      [
        [0, 0, 0, 0],
        [0.01, 1, 0.1, 0],
        [0.2, 2, 1, 0],
        [0, 1, 0, 2],
      ],
      3,
      (given) => {
        const values = given(0)
        const point = vec3(values.z, values.w, 0)
        const start = vec4(0, 1, 0, 0.12)
        const light = vec3(0, 1, 0)
        return [
          filterSpan(values.x, values.y, float(1024)),
          capsuleVisibility(point, light, start, vec4(0, 1, 0, 1)),
          capsuleVisibility(point, light, start, vec4(1, 1, 0, 1)),
        ]
      },
    )
    const results = []
    const channelChecks: { redChanges: number; darker: number; lighter: number }[] = []
    async function series(lighting: 'physical' | 'retro' | 'painted', parallel: boolean) {
      const shot = {
        position3D: { x: 0, y: 4, z: 6 },
        target3D: { x: 0, y: 0.45, z: 0 },
        ...(parallel && { projection: { type: 'orthographic' as const, height: 5 } }),
      }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      const solid = { background: [0, 0, 0, 1], draws: [actor(matrix)], program: { pass: 'mesh' as const } }
      const preset = lighting === 'physical' ? modern : vintage
      const draw = () => {
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        return graph
          .trace()
          .filter((row) => row.node.startsWith('shadow'))
          .map((row) => row.staticCasters)
      }
      let contact: Uint8Array | undefined
      async function capture(name: string, changes: Partial<PassSettings>) {
        const high = {
          ...preset.passes.low,
          shadowCascades: 2,
          shadowTaps: 16 as const,
          shadowReach: 6,
          sunShadow: 'cascades' as const,
          ...changes,
        }
        selection.setLook3D({
          ...preset,
          lighting,
          gridLines: 0,
          painted: { vertexLamps: false, lampFalloff: 1.5 },
          passes: { ...preset.passes, high },
        })
        const first = draw()
        const second = draw()
        const pixels = await graph.readScreen()
        const ids = await owner.read(owner.targets.get('owner'))
        let selfShadow = 0
        let figurePixels = 0
        let green = 0,
          red = 0
        if (changes.contactShadows || changes.capsuleShadows) {
          const values = await owner.read(owner.targets.get('occlusion'))
          if (changes.contactShadows) {
            if (contact) {
              const checks = { redChanges: 0, darker: 0, lighter: 0 }
              for (let i = 0; i < values.length; i += 4) {
                if (values[i] !== contact[i]) checks.redChanges++
                if (values[i + 1]! < contact[i + 1]!) checks.darker++
                if (values[i + 1]! > contact[i + 1]!) checks.lighter++
              }
              channelChecks.push(checks)
            }
            contact = values.slice()
          }
          for (let i = 0; i < values.length; i += 4) {
            if (ids[i] === 9 && ids[i + 1] === 0) {
              figurePixels++
              if (values[i + 1] !== 255) selfShadow++
            }
            if (values[i + 1]! < 250) green++
            if (values[i]! !== 255) red++
          }
        }
        const door = []
        let openDoor
        if (name === 'off' || changes.staticSunShadow) {
          open = true
          door.push(draw(), draw())
          openDoor = (await picture(await graph.readScreen())).presented
          open = false
        }
        const key = [lighting, parallel ? 'parallel' : 'perspective', name].join('-')
        return {
          key,
          ...measureShadows(pixels, parallel),
          figurePixels,
          selfShadow,
          textureBytes: owner.bytes().textures,
          first,
          second,
          door,
          openDoor,
          green,
          red,
          owner: (await picture(ids)).presented,
          ...(await picture(pixels)),
        }
      }
      if (lighting === 'painted' && !parallel) {
        const combined = { post: 'film', ambientOcclusion: 'full', contactShadows: 4, sunShadow: 'map' } as const
        await capture('contact', combined)
        await capture('combined', { ...combined, capsuleShadows: 8 })
      }
      return [
        await capture('off', {}),
        await capture('static', { staticSunShadow: true }),
        await capture('soft', { softShadows: true }),
        await capture('capsule', { capsuleShadows: 8 }),
      ]
    }
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        // oxlint-disable-next-line no-await-in-loop -- one graph owns the targets
        results.push(...(await series(lighting, false)), ...(await series(lighting, true)))
      }
    } finally {
      graph.controls.close()
    }
    return { api: owner.gpu.api, samples, results, channelChecks }
  })

// Sample the same strips of floor at each projection. Average across rows to suppress stone texture.
function measureShadows(pixels: Uint8Array, parallel: boolean) {
  const red = (x: number, y: number) => pixels[4 * (width * y + x)]!
  const strip = (x: number, y: number, length: number) =>
    Array.from({ length }, (_, i) => [-2, -1, 0, 1, 2].reduce((sum, dy) => sum + red(x + i, y + dy), 0) / 5)
  const slab = parallel ? strip(317, 192, 36) : strip(296, 185, 36)
  const step = parallel ? strip(167, 178, 14) : strip(189, 174, 14)
  const foot = parallel ? strip(248, 222, 10) : strip(248, 215, 10)
  const face = Array.from({ length: 36 }, (_, row) =>
    Array.from({ length: 10 }, (_pixel, column) => red(235 + column, 166 + row)),
  )
  const cap = strip(236, 158, 8)
  const floor = parallel ? strip(386, 140, 48) : strip(368, 160, 48)
  return { slab, step, foot, face, cap, floor }
}
