import { applyStencil, stencilState } from '../state/stencil.ts'
import { UnknownShaderName } from './warm.ts'
import {
  AdditiveBlending,
  AlwaysDepth,
  GreaterDepth,
  CubeTexture,
  CustomBlending,
  ZeroFactor,
  BackSide,
  DataTexture,
  DepthTexture,
  DoubleSide,
  FrontSide,
  Matrix4,
  NoBlending,
  NodeMaterial,
  NormalBlending,
  Vector2,
  Vector3,
  Vector4,
  type Node,
  type NodeBuilder,
  type Object3D,
  type Texture,
} from 'three/webgpu'
import { context, cubeTexture, mrt, texture, uniform, uniformArray } from 'three/tsl'
import type { GpuTexture, ShaderChoice, ShaderInput, ShaderNode, ShaderSource, DrawState } from '../contract/types.ts'

/** Supplies scalar, vector or texture data to a shader. */
export type InputValue = number | ArrayLike<number> | GpuTexture

function known(source: ShaderSource, kind: string, asked: readonly string[], names: readonly string[]) {
  for (const name of asked) {
    if (names.includes(name)) continue
    const message = `The shader "${source.name}" has no ${kind} "${name}". It has: ${names.join(', ') || 'none'}.`
    // An undeclared input comes from the shader itself, never from a stale manifest.
    if (kind === 'input') throw Error(message)
    throw new UnknownShaderName(message)
  }
}

/** Fills in what a choice leaves out, so that equal programs have equal keys. */
export function completeChoice(source: ShaderSource, { features = [], parameters = {} }: ShaderChoice = {}) {
  known(source, 'feature', features, source.features)
  const names = source.parameters.map(({ name }) => name)
  known(source, 'parameter', Object.keys(parameters), names)
  return {
    features: [...new Set(features)].toSorted(),
    parameters: Object.fromEntries(
      source.parameters
        .toSorted((first, second) => (first.name < second.name ? -1 : 1))
        .map(({ name, default: start }) => [name, parameters[name] ?? start]),
    ),
  }
}
export function completeState({ blend = 'none', cull = 'none', depth, stencil }: DrawState = {}) {
  depth ??= { test: true, write: blend === 'none' }
  return { blend, cull, ...(stencil && { stencil: stencilState(stencil) }), depth }
}
export function programKey(
  name: string,
  choice: Required<ShaderChoice>,
  { blend, cull, depth: { test, write }, stencil }: ReturnType<typeof completeState>,
) {
  const parameters = Object.entries(choice.parameters).map((entry) => entry.join('='))
  const depth = test === true ? 'test' : test
  const state = ['blend ' + blend, 'cull ' + cull, depth && 'depth ' + depth, write && 'depth write']
  if (stencil) state.push('stencil ' + Object.values(stencil).join(' '))
  return [name, ...choice.features, ...parameters, ...state.filter(Boolean)].join(' | ')
}

const vectors = { vec2: Vector2, vec3: Vector3, vec4: Vector4, mat4: Matrix4 }
type Input = { node: Node; set(value: InputValue): void }

function pictureInput(name: string, start: Texture): Input {
  const node = start instanceof CubeTexture ? cubeTexture(start) : texture(start)
  // The library joins two inputs that hold one picture, and they may hold two pictures in the next draw.
  Object.assign(node, { mergeable: false })
  return {
    node,
    set(value) {
      if (typeof value !== 'object' || !('texture' in value)) throw Error(`The input "${name}" takes a picture.`)
      node.value = value.texture
    },
  }
}

/**
 * Creates a shader input matching its declared type.
 * @param input - Input declaration.
 * @param parameters - Completed program parameters for a variable length.
 */
export function shaderInput(input: ShaderInput, parameters: Required<ShaderChoice>['parameters'] = {}): Input {
  return binding(input, parameters)
}

function binding(input: ShaderInput, parameters: Required<ShaderChoice>['parameters']): Input & { count?: number } {
  const { name, type } = input
  let { length } = input
  if (typeof length === 'object')
    length = length.base + length.each * Math.min(Number(parameters[length.parameter]), length.most)
  if (Number.isNaN(length)) throw RangeError(name)
  if (type === 'texture') return pictureInput(name, new DataTexture(new Uint8Array(4), 1, 1))
  if (type === 'cube') return pictureInput(name, new CubeTexture())
  if (type === 'depth') return pictureInput(name, new DepthTexture(1, 1))
  const create = (): number | Vector2 | Vector3 | Vector4 | Matrix4 => (type === 'f32' ? 0 : new vectors[type]())
  const values = Array.from({ length: length ?? 1 }, create)
  const node = length ? uniformArray(values, type === 'f32' ? 'float' : type) : uniform(values[0] as number)
  // Draws share a material, but each object supplies its own arrays (for example, a figure's bone rows).
  if (length) node.updateType = 'object'
  const size = { f32: 1, mat4: 16, vec2: 2, vec3: 3, vec4: 4 }[type]
  const count = size * values.length
  return {
    node,
    count,
    set(value) {
      const numbers = typeof value === 'number' ? [value] : (value as ArrayLike<number>)
      if (numbers.length !== count) throw Error(`The input "${name}" takes ${count} numbers and got ${numbers.length}.`)
      for (const [index, held] of values.entries()) {
        if (typeof held === 'number') values[index] = numbers[index]!
        else held.fromArray(numbers, index * size)
      }
      if (type === 'f32' && !length) Object.assign(node, { value: values[0] })
    },
  }
}

/** The library reads the outputs of a target from its own colour nodes. This gives it what the program wrote. */
class ProgramMaterial extends NodeMaterial {
  outputs: Readonly<Record<string, Node>> = {}
  override setupOutput(builder: NodeBuilder, colour: Node) {
    const target = builder.renderer.getRenderTarget()
    if (!target?.textures.length) return colour
    const shared = builder.renderer.getMRT()
    const written = mrt({ ...this.outputs, [target.texture.name]: colour })
    return shared ? shared.merge(written) : written
  }
}

const sides = { none: DoubleSide, back: FrontSide, front: BackSide }
const blends = { none: NoBlending, over: CustomBlending, premultiplied: NormalBlending, add: AdditiveBlending }

export function shaderBindings(
  source: ShaderSource,
  choice: Required<ShaderChoice>,
  globals: (name: string) => ShaderNode,
) {
  const enabled = (flag?: string) => !flag || choice.features.includes(flag)
  const active = ({ mode, feature }: ShaderInput & { mode?: string }) => enabled(mode) && enabled(feature)
  const read = source.inputs.filter(active)
  const inputs = new Map(read.map((input) => [input.name, binding(input, choice.parameters)]))
  const result = source.build({
    choice,
    globals,
    input(name): ShaderNode {
      known(source, 'input', [name], [...inputs.keys()])
      return inputs.get(name)!.node
    },
  })
  return { read, inputs, result }
}

export function makeProgram(
  source: ShaderSource,
  choice: Required<ShaderChoice>,
  state: ReturnType<typeof completeState>,
  globals: (name: string) => ShaderNode,
  key: string,
) {
  const { read, inputs, result } = shaderBindings(source, choice, globals)
  const material = new ProgramMaterial()
  material.name = key
  // One place then has one depth in every program that computes it alike, which a second pass over it relies on.
  material.contextNode = context({ invariant: true })
  material.fragmentNode = result.colour
  material.vertexNode = result.position ?? null
  material.depthNode = result.depth ?? null
  material.outputs = result.outputs ?? {}
  material.side = sides[state.cull]
  material.blending = blends[state.blend]
  // The default source-over factors cover RGB. Keep only uncovered sky in destination alpha.
  if (state.blend === 'over') material.blendSrcAlpha = ZeroFactor
  if (result.polygonOffset) {
    material.polygonOffset = true
    material.polygonOffsetFactor = result.polygonOffset.factor
    material.polygonOffsetUnits = result.polygonOffset.units
  }
  material.premultipliedAlpha = state.blend === 'premultiplied'
  material.transparent = state.blend !== 'none'
  // Without this the library draws a clear thing with two sides twice.
  material.forceSinglePass = true
  if (state.stencil) applyStencil(material, state.stencil)
  const { test, write } = state.depth
  material.depthTest = !!test
  material.depthWrite = write
  if (typeof test === 'string') material.depthFunc = test === 'always' ? AlwaysDepth : GreaterDepth
  return { material, inputs, read, outputs: Object.keys(material.outputs) }
}

const given = Symbol()
type Drawn = Object3D & { [given]?: Readonly<Record<string, InputValue>> }
/**
 * Gives a drawn thing the values that its program reads. They count from its next draw on.
 * @param object - Drawable receiving shader inputs.
 * @param values - Input values by name.
 */
export function setInputs(object: Object3D, values: Readonly<Record<string, InputValue>>) {
  const drawn: Drawn = object
  drawn[given] = values
}
export function applyInputs(object: Object3D, key: string, inputs: ReadonlyMap<string, Input>) {
  const values = (object as Drawn)[given] ?? {}
  const name = object.name || object.type
  for (const input of Object.keys(values))
    if (!inputs.has(input))
      throw Error(
        `"${name}" gives "${input}", which the program "${key}" does not read. It reads: ${[...inputs.keys()].join(', ')}.`,
      )
  for (const [input, { set }] of inputs) {
    const value = values[input]
    if (value === undefined) throw Error(`"${name}" does not give "${input}", which the program "${key}" reads.`)
    set(value)
  }
}
