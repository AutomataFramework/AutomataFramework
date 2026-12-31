import { filmLength, filmOffset } from '../../../src/shaders/physical/frame/layout.ts'
import { filteredCoverage } from '../../../src/shaders/splat/footprint.ts'
import { shortestFirst } from '../../../src/shaders/plain/splat.ts'
import { mat3, uvec4 } from 'three/tsl'
import type { Node, UniformArrayNode } from 'three/webgpu'
import { drawGraphScreen as drawScreen } from '../render-graph/reference.ts'
import { evaluate, withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { bayerThreshold } from '@automataframework/core/render'
import { clipDepth } from '../../../src/shaders/shared/fade.ts'
import { retroLight, studioLight } from '../../../src/shaders/shared/light.ts'
import { skinMatrix } from '../../../src/shaders/shared/skin.ts'
import {
  splatAxis,
  splatNearFade,
  splatDepthRadius,
  splatEllipse,
  splatInView,
  splatNormal,
  splatSlope,
} from '../../../src/shaders/splat/splat.ts'
import { automataLook } from '../../../src/shaders/plain/automata.ts'
import { plainLook } from '../../../src/shaders/plain/look.ts'
import automataPalette from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }
import { samples } from '../../lib/reference-looks.ts'
import { axes, covers, depths, ellipses, lights, rows, skins, thresholds } from './reference.ts'
import { unpackOwner, unpackDepth, screenPass, targetWriter, type GpuNumbers } from '@automataframework/core/render'

const parts = (vector: Node<'vec3'>) => [vector.x, vector.y, vector.z]
/** Every shared function over its cases. */
export const functions = (api: Api) =>
  withOwner(api, async (owner) => ({
    thresholds: await evaluate(owner, 'bayer', thresholds.cases, 1, (given) => [bayerThreshold(given(0).xy)]),
    lights: await evaluate(owner, 'light', lights.cases, 2, (given) => [
      retroLight(given(0).xyz, given(1), given(2).xy),
      studioLight(given(0).xyz),
    ]),
    ellipses: await evaluate(owner, 'ellipse', ellipses.cases, 8, (given) => {
      const slope = (index: number) => splatSlope(given(index), given(0)).toVar()
      const slopes = [slope(1), slope(2), slope(3)] as const
      const ellipse = splatEllipse(...slopes, given(0).w, given(4).xy).toVar()
      const fade = splatNearFade(given(0), splatDepthRadius(given(1), given(2), given(3)), given(4).z, false)
      return [
        splatInView(given(0), fade).select(1, 0),
        slopes[0].x,
        slopes[0].y,
        ...parts(ellipse.xyz),
        ellipse.w,
        fade,
      ]
    }),
    axes: await evaluate(owner, 'axes', axes.cases, 12, (given) => {
      const all = [given(0).xyz, given(1).xyz, given(2).xyz] as const
      const sorted = shortestFirst(mat3(...all)).toVar()
      const normal = splatNormal(all, [given(3).xy, given(3).zw], mat3(1, 0, 0, 0, 1, 0, 0, 0, 1)).toVar()
      return [...[0, 1, 2].flatMap((index) => parts(splatAxis(sorted, index))), ...parts(normal)]
    }),
    covers: await evaluate(owner, 'covers', covers.cases, 1, (given) => [filteredCoverage(given(0).yz, given(0).x)]),
    depths: await evaluate(owner, 'depth', depths.cases, 1, (given) => [clipDepth(given(0))]),
    skins: await evaluate(
      owner,
      'skin',
      skins.cases,
      16,
      (given, input) => {
        const matrix = skinMatrix(
          input('boneRows') as unknown as UniformArrayNode<'vec4'>,
          uvec4(given(0)),
          given(1),
        ).toVar()
        return [0, 1, 2, 3].flatMap((index) => {
          const { x, y, z, w } = splatAxis(matrix as never, index) as unknown as Node<'vec4'> &
            Record<'x' | 'y' | 'z' | 'w', Node<'float'>>
          return [x, y, z, w]
        })
      },
      { boneRows: rows },
    ),
  }))

/** Both looks over a picture whose light, depth and owners change from pixel to pixel. */
export const looks = async (api: Api) => {
  const { plain, automata } = await compareLooks(api, samples(), 0.1, 100)
  return { plain, automata }
}
export const compareLooks = (api: Api, source: ReturnType<typeof samples>, near: number, far: number) =>
  withOwner(api, async (owner) => {
    const { width, height, colour, depth, owner: ids } = source
    const given = (name: string, numbers: Uint8Array) => {
      const made = owner.texture(name, { width, height, format: 'rgba8unorm', use: ['read'] })
      made.write(numbers as GpuNumbers)
      return made
    }
    const packed = Array.from(depth, (value) => Math.round(value * 0xffffff))
    const inputs = {
      colour: given('colour', colour),
      depth: given(
        'depth',
        Uint8Array.from(packed.flatMap((value) => [value & 255, (value >> 8) & 255, value >> 16, 255])),
      ),
      owner: given('ids', Uint8Array.from([...ids].flatMap((value) => [value & 255, value >> 8, 0, 255]))),
    }
    const into = (name: string, format: 'rgba8unorm' | 'depth24plus') =>
      owner.texture(name, { width, height, format, use: ['read', 'target'] })
    const drawn = {
      colour: into('drawn', 'rgba8unorm'),
      owner: into('owner', 'rgba8unorm'),
      depth: into('drawn depth', 'depth24plus'),
    }
    const screen = screenPass(owner.renderer)
    screen.draw(owner.programs.program(targetWriter), owner.target([drawn.colour, drawn.owner], drawn.depth), inputs)
    screen.destroy()
    const plain = await drawScreen(owner, plainLook, { width, height }, { inputs: { colour: drawn.colour } })
    const values = new Float32Array([
      92,
      140,
      186,
      224,
      255,
      ...automataPalette.colours.map((hex) => Number.parseInt(hex.slice(1), 16)),
    ])
    const film = new Float32Array(filmLength * 4)
    film.set(
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, far / (near - far), -1, 0, 0, (near * far) / (near - far), 0],
      filmOffset.projection,
    )
    const automata = await drawScreen(
      owner,
      automataLook,
      { width, height },
      {
        inputs: { colour: drawn.colour, depth: drawn.depth, owners: drawn.owner, film, values },
        choice: { features: ['EDGES'] },
      },
    )
    return {
      plain: [...plain],
      automata: [...automata],
      colour: [...(await owner.read(drawn.colour))],
      owner: [...unpackOwner(await owner.read(drawn.owner))],
      depth: [...unpackDepth(await owner.read(drawn.depth))],
    }
  })
