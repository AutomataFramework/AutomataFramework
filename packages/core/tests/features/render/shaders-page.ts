import { screenUV, vec4 } from 'three/tsl'
import type { Node, UniformArrayNode } from 'three/webgpu'
import {
  grade,
  sharpen,
  targetWriter,
  tone,
  unpackDepth,
  unpackOwner,
  screenPass,
  type ShaderSource,
} from '../../../src/render.ts'
import { drawScreen, evaluate, withOwner, type Api } from '../../lib/shader-fixture.ts'
import { films, picture, toneCases } from './shader-reference.ts'

export const tones = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(owner, 'tone', toneCases, 3, (given) => {
      const film = { element: given } as unknown as UniformArrayNode<'vec4'>
      const colour = tone(film, given(5).rgb, given(6).xy).toVar()
      return [colour.r, colour.g, colour.b]
    }),
  )

const { width, height, bytes } = picture
export const sharpened = (api: Api) =>
  withOwner(api, async (owner) => {
    const image = owner.texture('picture', { width, height, format: 'rgba8unorm', filter: 'linear', use: ['read'] })
    image.write(bytes)
    const source: ShaderSource = {
      name: 'sharpen',
      features: [],
      parameters: [],
      inputs: [
        { name: 'picture', type: 'texture' },
        { name: 'strength', type: 'f32' },
      ],
      build: ({ input }) => ({
        colour: vec4(sharpen(input('picture') as never, input('strength') as Node<'float'>, screenUV), 1),
      }),
    }
    const results: number[][] = []
    for (const strength of [0, 0.24, 1]) {
      // oxlint-disable-next-line no-await-in-loop -- one picture at a time
      const pixels = await drawScreen(owner, source, picture, { inputs: { picture: image, strength } })
      results.push([...pixels])
    }
    return results
  })

/** The whole last step, from a drawn picture, with and without its sharpening. */
export const graded = (api: Api) =>
  withOwner(api, async (owner) => {
    const image = owner.texture('picture', { width, height, format: 'rgba8unorm', filter: 'linear', use: ['read'] })
    image.write(bytes)
    const inputs = { picture: image, film: films.at(-2)! }
    const plain = await drawScreen(owner, grade, picture, { inputs })
    const sharp = await drawScreen(owner, grade, picture, { inputs, choice: { features: ['SHARPEN'] } })
    const grain = await drawScreen(owner, grade, picture, { inputs: { ...inputs, film: inputs.film.with(15, 1) } })
    return { plain: [...plain], sharp: [...sharp], grain: [...grain] }
  })

/** Three pictures go into the targets of a pass, and come back as they were. */
export const written = (api: Api) =>
  withOwner(api, async (owner) => {
    const size = { width: 7, height: 5 }
    const texels = Array.from({ length: 35 }, (_, index) => index)
    const colour = Uint8Array.from({ length: 140 }, (_, index) => (index * 37) % 256)
    const depths = texels.map((index) => (index === 34 ? 0xffffff : index * 487201))
    const depth = Uint8Array.from(depths.flatMap((value) => [value & 255, (value >> 8) & 255, value >> 16, 255]))
    const owners = texels.map((index) => (index * 1927) % 65536)
    const ids = Uint8Array.from(owners.flatMap((value) => [value & 255, value >> 8, 0, 255]))
    const given = (name: string, numbers: Uint8Array<ArrayBuffer>) => {
      const made = owner.texture(name, { ...size, format: 'rgba8unorm', use: ['read'] })
      made.write(numbers)
      return made
    }
    const inputs = { colour: given('colour', colour), depth: given('depth', depth), owner: given('ids', ids) }
    const into = (name: string, format: 'rgba8unorm' | 'depth24plus') =>
      owner.texture(name, { ...size, format, use: ['read', 'target'] })
    const [drawn, drawnOwner, drawnDepth] = [
      into('drawn', 'rgba8unorm'),
      into('owner', 'rgba8unorm'),
      into('drawn depth', 'depth24plus'),
    ]
    const screen = screenPass(owner.renderer)
    screen.draw(owner.programs.program(targetWriter), owner.target([drawn, drawnOwner], drawnDepth), inputs)
    screen.destroy()
    const found = unpackDepth(await owner.read(drawnDepth))
    return {
      colour: (await owner.read(drawn)).every((value, index) => value === colour[index]),
      owner: unpackOwner(await owner.read(drawnOwner)).every((value, index) => value === owners[index]),
      depth: Math.max(...found.map((value, index) => Math.abs(Math.round(value * 0xffffff) - depths[index]!))),
    }
  })
