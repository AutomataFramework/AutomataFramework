import { modeInputs } from '../../lib/offline-shader.ts'
import { scene as sceneShader } from '../../../src/shaders/forward/programs.ts'
import { expect, test } from 'bun:test'
import { programGeometry, shaderInput, type RenderOwner, type ShaderNode } from '@automataframework/core/render'
import { texture } from 'three/tsl'
import {
  NodeMaterial,
  PerspectiveCamera,
  Mesh,
  ArrayElementNode,
  ConditionalNode,
  ConstNode,
  OperatorNode,
  SplitNode,
  TextureNode,
  UniformArrayNode,
  Scene,
  Texture,
  type Vector4,
  WebGPURenderer,
  WGSLNodeBuilder,
} from 'three/webgpu'
import { qualityPresets } from '../../../src/appearance/passes.ts'
import { defaultSplatLod } from '../../../src/figure-draw/render/shared.ts'
import type { Batch } from '../../../src/geometry/batches.ts'
import { physicalStages } from '../../../src/look-engine/physical/nodes.ts'
import { filmStages } from '../../../src/render-graph/stages/nodes.ts'
import type { NodeContext } from '../../../src/render-graph/types.ts'
import { filmInput } from '../../../src/shaders/physical/frame/frame.ts'
import { filmOffset } from '../../../src/shaders/physical/frame/layout.ts'
import { batchFloats, figureOffset } from '../../../src/shaders/shared/layout.ts'
import { cardComposite } from '../../../src/shaders/film/screen/cards.ts'
import { filmCopy, filmTemporal } from '../../../src/shaders/film/screen/resolve.ts'
import { frame } from './frame.ts'

// Build deferred TSL functions offline. The renderer has no device or shared bind groups.
function fragment(colour: ShaderNode) {
  const renderer = new WebGPURenderer({ canvas: { width: 320, height: 180 } as HTMLCanvasElement })
  Object.assign(renderer, { _bindings: undefined })
  Object.assign(renderer.backend, { renderer })
  const material = new NodeMaterial()
  material.fragmentNode = colour
  const builder = new WGSLNodeBuilder(new Mesh(programGeometry('mesh'), material), renderer)
  builder.scene = new Scene()
  builder.camera = new PerspectiveCamera()
  const program = builder as unknown as { build(): void; nodes: Set<ShaderNode> }
  program.build()
  return [...program.nodes]
}

function reads(expression: ShaderNode, target: string) {
  let found = false
  expression.traverse((node) => {
    if (node instanceof TextureNode && node.value.name === target) found = true
  })
  return found
}

function historyFlag(node: ShaderNode) {
  if (!(node instanceof SplitNode) || node.components !== 'y') return false
  const row = node.node
  return (
    row instanceof ArrayElementNode &&
    row.indexNode instanceof ConstNode &&
    row.indexNode.value === 6 &&
    row.node instanceof UniformArrayNode &&
    row.node.array?.length === filmInput.length
  )
}

// A check under OR would still let a frame-zero sample through. Only follow required conditions.
function requiresPositive(condition: ShaderNode, matches: (node: ShaderNode) => boolean): boolean {
  if (!(condition instanceof OperatorNode)) return false
  const { op, aNode, bNode } = condition
  if (op === '&&') return requiresPositive(aNode, matches) || requiresPositive(bNode, matches)
  return (op === '>' || op === '!=') && bNode instanceof ConstNode && bNode.value === 0 && matches(aNode)
}

function expectGatedHistory(nodes: ShaderNode[], target: string) {
  expect(
    nodes.some(
      (node) =>
        node instanceof ConditionalNode &&
        requiresPositive(node.condNode, historyFlag) &&
        reads(node.ifNode, target) &&
        node.elseNode &&
        !reads(node.elseNode, target),
    ),
    target,
  ).toBe(true)
}

const read = (name: string) => texture(Object.assign(new Texture(), { name }))

const litPixel = (node: ShaderNode) =>
  node instanceof SplitNode &&
  node.components === 'w' &&
  node.node instanceof TextureNode &&
  !node.node.sampler &&
  node.node.value.name === 'normal'

function graph(tier: keyof typeof qualityPresets) {
  const settings = qualityPresets[tier]
  const targets = new Map<string, { scale?: number; history?: boolean }>()
  const owner = {
    gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
    globalUniforms: {},
    buffer: () => ({ destroy() {} }),
    targets: { add: targets.set.bind(targets), get: () => ({ description: { width: 320, height: 180 } }) },
  } as unknown as RenderOwner
  const nodes = filmStages(owner, settings, {
    lights: new Float32Array(16),
    film: new Float32Array(64),
    surfaces: [],
    shadowViews: Array.from({ length: settings.shadowCascades }, () => new Float32Array(16)),
  })
  const context: NodeContext = {
    owner,
    read,
    previous(name) {
      expect(targets.get(name)?.history, name).toBe(true)
      return read('previous_' + name)
    },
    scene: () => ({}),
    compute: () => {},
  }
  return { nodes, targets, context }
}

for (const tier of ['high', 'ultra'] as const)
  test(tier + ' copies current occlusion only onto lit full-resolution pixels, including frame zero', () => {
    const { nodes, targets, context } = graph(tier)
    const copy = nodes.find((node) => node.name === 'colour-copy')!
    expect(copy.reads).toContain('normal')
    expect(copy.reads).toContain('occlusion')
    expect(copy.reads).not.toContain('velocity')
    expect(targets.has('normal')).toBe(true)
    expect(targets.get('normal')).not.toHaveProperty('size')
    expect(targets.get('normal')!.scale ?? 1).toBe(1)
    expect(targets.get('occlusion')?.scale).toBe(tier === 'high' ? 0.5 : 1)
    const inputs = filmCopy.inputs.filter((input) => input.feature === 'OCCLUSION' && input.type === 'texture')
    expect(inputs.map((input) => input.name)).toEqual(expect.arrayContaining(['normal', 'occlusion']))
    expect(filmCopy.inputs.map((input) => input.name)).not.toContain('velocity')
    const compiled = fragment(copy.build(context).copy!)
    expect(compiled.some(historyFlag)).toBe(false)
    expect(
      compiled.some(
        (node) =>
          node instanceof ConditionalNode &&
          requiresPositive(node.condNode, litPixel) &&
          reads(node.ifNode, 'occlusion') &&
          node.elseNode instanceof ConstNode &&
          node.elseNode.value === 1,
      ),
    ).toBe(true)
  })

test('velocity reprojects history and never a current picture', () => {
  expect(filmTemporal.inputs.map((input) => input.name)).toEqual(expect.arrayContaining(['velocity', 'history']))
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const { nodes, context } = graph(tier)
    const readers = nodes.filter((node) => node.reads.includes('velocity'))
    if (qualityPresets[tier].antiAliasing === 'temporal') expect(readers.length).toBeGreaterThan(0)
    for (const node of readers) {
      const compiled = Object.values(node.build(context)).flatMap(fragment)
      const shifted = compiled.filter(
        (sample): sample is TextureNode =>
          sample instanceof TextureNode && !!sample.uvNode && reads(sample.uvNode, 'velocity'),
      )
      expect(shifted.length, node.name).toBeGreaterThan(0)
      for (const sample of shifted) {
        expect(sample.value.name, node.name).toStartWith('previous_')
        expectGatedHistory(compiled, sample.value.name)
      }
    }
  }
})

test('forward specular occlusion rejects previous AO on frame zero', () => {
  const inputs = new Map(
    modeInputs(sceneShader, ['PHYSICAL']).map((input) => [input.name, shaderInput(input, { lights: 4 }).node]),
  )
  expect(inputs.has('previousAO')).toBe(true)
  inputs.set('previousAO', read('previousAO'))
  const { colour } = sceneShader.build({
    globals: weatherGlobal,
    choice: { features: ['PHYSICAL', 'HDR', 'OCCLUSION'], parameters: { lights: 4 } },
    input: (name) => inputs.get(name)!,
  })
  expectGatedHistory(fragment(colour), 'previousAO')
})

test('late colour samples only the card layer and the requested HDR inputs, never the finished screen or history', () => {
  for (const features of [[], ['HDR'], ['HDR', 'METER'], ['HDR', 'BLOOM'], ['HDR', 'METER', 'BLOOM', 'DEBAND']]) {
    const { colour } = cardComposite.build({
      globals: () => {
        throw Error('Unexpected global')
      },
      choice: { features, parameters: {} },
      input: (name) => (name === 'film' ? shaderInput(filmInput, {}).node : read(name)),
    })
    const samples = new Set(fragment(colour).flatMap((node) => (node instanceof TextureNode ? [node.value.name] : [])))
    expect(samples).toEqual(
      new Set([
        'image',
        ...(features.includes('BLOOM') ? ['glow'] : []),
        ...(features.includes('METER') ? ['meter'] : []),
      ]),
    )
  }
})

function weatherGlobal(name: string) {
  if (name === 'grown' || name === 'surfaceRain')
    return shaderInput({ name, type: name === 'grown' ? 'f32' : 'vec4' }).node
  throw Error('Unexpected global ' + name)
}

for (const mode of ['PHYSICAL', 'RETRO'])
  test(mode + ' scene builds the rain and glass branches offline', () => {
    const parameters = { lights: 4 }
    const inputs = new Map(
      modeInputs(sceneShader, [mode]).map((input) => [input.name, shaderInput(input, parameters).node]),
    )
    const { colour } = sceneShader.build({
      globals: weatherGlobal,
      choice: { features: [mode, 'ORTHOGRAPHIC'], parameters },
      input: (name) => inputs.get(name)!,
    })
    expect(fragment(colour).some((node) => node instanceof ConditionalNode)).toBe(true)
  })

function batch(id: number, pass: 'mesh' | 'splat'): Batch {
  const uniforms = new Float32Array(batchFloats)
  uniforms[figureOffset.owner] = id
  return { uniforms, geometry: { program: { pass }, vertices: new Float32Array(pass === 'mesh' ? 3 * 11 : 16) } }
}

function temporalHistory() {
  const view = frame(32, 32)
  let previous = false
  const owner = {
    globalUniforms: { declare() {}, set() {} },
    gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
    renderer: { domElement: view },
    texture: () => ({ write() {}, destroy() {} }),
    programs: { program: () => ({ material: new NodeMaterial(), inputs: [] }) },
    targets: { width: 32, height: 32, add() {}, get: () => ({}), previous: () => previous },
  } as unknown as RenderOwner
  const passes = { ...qualityPresets.low, antiAliasing: 'temporal' as const, hdr: true, shadowCascades: 0 }
  const nodes = physicalStages(owner, passes, { splatLod: defaultSplatLod }, null)
  const temporal = nodes.find((node) => node.name === 'temporal-aa')!
  const output = temporal.build({ owner, read, previous: read, scene: () => ({}), compute() {} })
  const film = fragment(output.resolved!).find(
    (node): node is UniformArrayNode<'vec4'> =>
      node instanceof UniformArrayNode && node.array?.length === filmInput.length,
  )!
  function draw(...draws: Batch[]) {
    view.draws.solid.draws = draws
    for (const node of nodes) node.update?.(view)
    previous = true
    return (film.array as Vector4[]).flatMap((row) => row.toArray())[filmOffset.hasPreviousFrame]
  }
  return {
    draw,
    reset() {
      previous = false
    },
    [Symbol.dispose]() {
      for (const node of nodes) node.destroy?.()
    },
  }
}

test('temporal history skips one frame when a visible figure changes surface kinds', () => {
  using history = temporalHistory()
  const { draw } = history
  const mesh = batch(1, 'mesh')
  const splat = batch(1, 'splat')
  const other = batch(2, 'splat')
  expect(draw(mesh)).toBe(0)
  expect(draw(mesh, batch(1, 'mesh'))).toBe(1)
  expect(draw(mesh, other)).toBe(1)
  expect(draw(splat, batch(2, 'mesh'))).toBe(0)
  expect(draw(splat)).toBe(1)
  expect(draw(mesh)).toBe(0)
  expect(draw(mesh)).toBe(1)
  expect(draw(mesh, splat)).toBe(0)
  expect(draw(splat, mesh)).toBe(1)
  expect(draw(other)).toBe(0)
  expect(draw(other)).toBe(1)
  expect(draw(mesh, other)).toBe(1)
  history.reset()
  expect(draw(mesh)).toBe(0)
  expect(draw(mesh)).toBe(1)
})

test('temporal history skips one frame when replacement entities draw different surface kinds', () => {
  using history = temporalHistory()
  const { draw } = history
  const mesh = batch(2, 'mesh')
  const splat = batch(4, 'splat')
  expect(draw(mesh)).toBe(0)
  expect(draw(mesh)).toBe(1)
  expect(draw(splat)).toBe(0)
  expect(draw(splat)).toBe(1)
  expect(draw(mesh)).toBe(0)
  expect(draw(mesh)).toBe(1)
  expect(draw(batch(6, 'mesh'))).toBe(1)
})

test('temporal history resets when the figure pair switches between mesh and splat entities', () => {
  using history = temporalHistory()
  const { draw } = history
  const meshes = [batch(2, 'mesh'), batch(3, 'mesh')]
  const splats = [batch(4, 'splat'), batch(5, 'splat')]
  expect(draw(...meshes)).toBe(0)
  expect(draw(...meshes)).toBe(1)
  expect(draw(...splats)).toBe(0)
  expect(draw(...splats)).toBe(1)
  expect(draw(...meshes)).toBe(0)
  expect(draw(...meshes)).toBe(1)
})
