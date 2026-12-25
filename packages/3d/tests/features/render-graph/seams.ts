import { createSimulation, defineGame, drawFrame, engineFor, openRenderer } from '@automataframework/core'
import {
  filterRunner,
  gradeFilter,
  openRenderOwner,
  type ShaderSource,
  type RenderOwner,
} from '@automataframework/core/render'
import { Mesh, MeshBasicNodeMaterial, PlaneGeometry, Scene, type Node } from 'three/webgpu'
import { vec4 } from 'three/tsl'
import {
  module3D,
  render3D,
  plainLook3D,
  camera3D,
  drawBox3D,
  setGlobalUniform3D,
  type RenderNode3D,
} from '../../../src/index.ts'
import { createRenderGraph3D } from '../../../src/render-graph/graph.ts'
import { frame } from './frame.ts'
import { manifest } from '../../lib/blockout/game.ts'
import clay from '../../../../../docs/examples/blue-clay.json' with { type: 'json' }

type Api = 'webgpu' | 'webgl2'
const open = (api: Api, canvas = document.createElement('canvas')) =>
  openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
export async function mask(api: Api) {
  const owner = await open(api)
  const { targets } = owner
  targets.resize(16, 16)
  targets.add('colour', { format: 'rgba8unorm' })
  targets.add('depth', { format: 'depth24plus' })
  const graph = createRenderGraph3D(owner, [
    square('fill', 2, 0x00ff00, { reference: 37, order: 1, compare: 'equal' }),
    square('mask', 1, 0xff0000, { reference: 37, pass: 'replace', order: -1 }),
    square('base', 2, 0x000000),
  ])
  try {
    graph.run(frame(16, 16))
    const pixels = Array.from(await owner.read(targets.get('colour')))
    return { api: owner.gpu.api, names: graph.names, format: targets.get('depth').description.format, pixels }
  } finally {
    graph.destroy()
    await owner.destroy()
  }
}

async function deband(owner: RenderOwner) {
  const source = owner.texture('grey', { width: 16, height: 16, format: 'rgba8unorm', use: ['read'] })
  source.write(new Uint8Array(16 * 16 * 4).fill(128))
  const runner = filterRunner(
    owner,
    [gradeFilter],
    [{ name: 'grade', id: 'grade', on: true, settings: { deband: true, lift: 0.002 } }],
  )

  const capture = async (milliseconds: number) =>
    owner.read(runner.draw(source, { ...frame(16, 16), milliseconds }, { lessMotion: false, lessFlashing: false }))
  try {
    const first = await capture(0)
    const second = await capture(3000)
    return {
      repeat: first.every((value, index) => value === second[index]),
      levels: [...new Set(first.filter((_, index) => index % 4 === 0))].toSorted(),
    }
  } finally {
    source.destroy()
    runner.destroy()
  }
}
const ink: ShaderSource = {
  name: 'ink',
  features: [],
  parameters: [],
  inputs: [{ name: 'tint', type: 'vec3' }],
  build: ({ input, globals }) => ({
    colour: vec4((input('tint') as Node<'vec3'>).mul(globals('sun') as Node<'float'>), 1),
  }),
}
const light: ShaderSource = {
  name: 'light',
  features: [],
  parameters: [],
  inputs: [],
  build: ({ globals }) => ({ colour: vec4(0, globals('sun') as Node<'float'>, 0, 1) }),
}
const files = [
  { ...clay, id: 'boxes', shader: 'paint' },
  { ...clay, id: 'light-box', shader: 'glow' },
  { ...clay, id: 'window', stencil: { reference: 9, pass: 'replace', order: 1 } },
  { ...clay, id: 'inside', stencil: { reference: 9, compare: 'equal', order: 2 } },
  {
    format: 1,
    kind: 'shader',
    id: 'paint',
    use: 'material',
    source: 'ink',
    fields: [{ id: 'tint', label: 'Tint', type: 'colour', start: '#ff0000', per: 'instance' }],
  },
  { format: 1, kind: 'shader', id: 'glow', use: 'material', source: 'light', fields: [] },
]
const contentFiles = files.map(({ id, kind }) => ({ id, kind, path: id + '.json' }))
export async function boxes(api: Api) {
  const canvas = document.createElement('canvas')
  const owner = await open(api, canvas)
  let mode = 'boxes'
  const look = plainLook3D()
  const game = defineGame({
    modules: [module3D({ looks: [look], globalUniforms: { sun: 'f32', wind: 'vec3' }, shaders: [ink, light] })],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          camera3D(renderer, { position3D: { x: 0, y: 0, z: 5 }, target3D: { x: 0, y: 0, z: 0 }, fieldOfView: 90 })
          if (mode === 'boxes') {
            setGlobalUniform3D(renderer, 'sun', 128 / 255)
            for (let index = 0; index < 100; index++)
              drawBox3D(renderer, {
                material: 'boxes',
                position3D: { x: (index % 10) - 4.5, y: 4.5 - Math.floor(index / 10), z: 0 },
                scale3D: { x: 0.75, y: 0.75, z: 0.01 },
                ...(index && { instanceUniforms: { tint: [0, index / 128, 1] } }),
              })
          } else if (mode === 'global') drawBox3D(renderer, { material: 'light-box', position3D: { x: 0, y: 0, z: 0 } })
          else if (mode === 'mask') {
            drawBox3D(renderer, {
              material: 'inside',
              position3D: { x: 0, y: 0, z: 1 },
              color: '#00ff00',
              scale3D: { x: 5, y: 5, z: 0.1 },
            })
            drawBox3D(renderer, {
              material: 'window',
              position3D: { x: 0, y: 0, z: 0 },
              color: '#ff0000',
              scale3D: { x: 2, y: 2, z: 0.1 },
            })
          } else drawBox3D(renderer, { position3D: { x: 0, y: 0, z: 0 } })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest: { ...manifest, size: [100, 100], content: contentFiles },
    read: async (path) => new Blob([JSON.stringify(files.find((file) => file.id + '.json' === path))]),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const stage = renderer.shared(render3D)
  stage.limitPixelRatio(1)
  const capture = async (name: string) => {
    mode = name
    drawFrame(simulation, renderer)
    return stage.readTargets()
  }
  const plain = await capture('plain')
  const bytes = owner.bytes()
  const keys = () =>
    owner.programs
      .seen()
      .filter((entry) => entry.source === 'plain mesh' && !entry.state?.stencil)
      .map(({ id }) => owner.programs.text(id))
  const programs = keys()
  const first = await capture('boxes')
  const trace = stage.trace3D().find((row) => row.node === 'forward')!
  const centres = Array.from({ length: 100 }, (_, index) => {
    const pixel = (Math.floor(index / 10) * 10 + 5) * 100 + (index % 10) * 10 + 5
    return [first.owner[pixel], ...first.colour.slice(pixel * 4, pixel * 4 + 3)]
  })
  const second = await capture('global')
  const maskedFrame = await capture('mask')
  const masked = owner.targets.get('depth').description.format
  const again = await capture('plain')
  const depth = owner.targets.get('depth').description.format
  const result = {
    api: owner.gpu.api,
    centres,
    draws: trace.draws,
    triangles: trace.triangles,
    green: second.colour[5050 * 4 + 1],
    masked,
    window: [maskedFrame.owner[5050], maskedFrame.owner[5030]],
    depth,
    bytes,
    programs: programs.length,
    same:
      JSON.stringify(programs) === JSON.stringify(keys()) &&
      JSON.stringify(bytes) === JSON.stringify(owner.bytes()) &&
      plain.colour.every((value, index) => value === again.colour[index]),
    names: owner.globalUniforms.names,
    fields: look.material({ ...clay, repeat: [1, 1], id: 'boxes', shader: 'paint' }, owner).instanceUniforms,
    noise: await deband(owner),
  }
  stage.release()
  return { ...result, released: stage.gpuBytes3D() }
}

function square(name: string, size: number, colour: number, stencil?: RenderNode3D['stencil']): RenderNode3D {
  const material = new MeshBasicNodeMaterial({ color: colour, depthWrite: false })
  const geometry = new PlaneGeometry(size, size)
  const scene = new Scene().add(new Mesh(geometry, material))
  return {
    name,
    reads: [],
    writes: ['colour', 'depth'],
    ...(stencil && { stencil }),
    build: (context) => context.scene({ name, scene, ...(!stencil && { clear: [0, 0, 0, 1] }) }),
    destroy() {
      material.dispose()
      geometry.dispose()
    },
  }
}
