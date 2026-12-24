import { Fn, If, float, floatBitsToUint, int, ivec2, screenCoordinate, textureLoad, uint, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import {
  openRenderOwner,
  screenPass,
  type InputValue,
  type RenderOwner,
  type ShaderChoice,
  type ShaderContext,
  type ShaderSource,
} from '../../src/render.ts'

export type Api = 'webgpu' | 'webgl2'
/** Opens a renderer for one piece of work, and ends it. */
export async function withOwner<Result>(api: Api, work: (owner: RenderOwner) => Promise<Result>) {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  try {
    return await work(owner)
  } finally {
    await owner.destroy()
  }
}

/** Runs a full-screen program into a picture of its own, and reads that back. */
export async function drawScreen(
  owner: RenderOwner,
  source: ShaderSource,
  { width, height }: { width: number; height: number },
  { choice, inputs }: { choice?: ShaderChoice; inputs?: Readonly<Record<string, InputValue>> } = {},
) {
  const target = owner.renderTexture('result', { width, height, colour: 'rgba8unorm' })
  const screen = screenPass(owner.renderer)
  screen.draw(owner.programs.program(source, choice), target.target, inputs)
  const bytes = await target.read()
  screen.destroy()
  target.destroy()
  return bytes
}

/**
 * Works out nodes on the GPU for many cases at once. Each case is a list of numbers, which the nodes get four at a
 * time. The result has one list of numbers for each case, exact to the last bit: a float target would need an
 * extension on WebGL2, so the bits go through a picture of bytes. `count` is how many numbers `nodes` gives.
 */
export async function evaluate(
  owner: RenderOwner,
  name: string,
  cases: readonly (readonly number[])[],
  count: number,
  nodes: (given: (index: number) => Node<'vec4'>, input: ShaderContext['input']) => readonly Node<'float'>[],
  /** Arrays of rows of four, by name, for a function that reads one. */
  arrays: Readonly<Record<string, Float32Array>> = {},
): Promise<number[][]> {
  const rows = Math.ceil(cases[0]!.length / 4)
  const numbers = new Float32Array(cases.length * rows * 4)
  for (const [column, values] of cases.entries())
    for (const [index, value] of values.entries())
      numbers[(Math.floor(index / 4) * cases.length + column) * 4 + (index % 4)] = value
  const given = owner.texture(name, { width: cases.length, height: rows, format: 'rgba32float', use: ['read'] })
  given.write(numbers)
  const source: ShaderSource = {
    name,
    features: [],
    parameters: [],
    inputs: [
      { name: 'cases', type: 'texture' },
      ...Object.entries(arrays).map(([array, { length }]) => ({
        name: array,
        type: 'vec4' as const,
        length: length / 4,
      })),
    ],
    build: ({ input }) => ({
      colour: Fn(() => {
        const at = ivec2(screenCoordinate.xy).toVar()
        const read = (row: number) => vec4(textureLoad(input('cases') as TextureNode, ivec2(at.x, int(row)))).toVar()
        const results = nodes(read, input).map((node) => float(node).toVar())
        const result = float(0).toVar()
        for (const [index, node] of results.entries())
          If(at.y.equal(int(index)), () => {
            result.assign(node)
          })
        const bits = uint(floatBitsToUint(result) as never).toVar()
        const byte = (shift: number) => float(bits.shiftRight(shift).bitAnd(255)).div(255)
        return vec4(byte(0), byte(8), byte(16), byte(24))
      })(),
    }),
  }
  const bytes = await drawScreen(
    owner,
    source,
    { width: cases.length, height: count },
    { inputs: { cases: given, ...arrays } },
  )
  given.destroy()
  const results = new Float32Array(bytes.slice().buffer)
  return cases.map((_, column) => Array.from({ length: count }, (_row, row) => results[row * cases.length + column]!))
}
