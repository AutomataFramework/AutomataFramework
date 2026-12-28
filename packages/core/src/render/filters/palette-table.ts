import { Fn, screenCoordinate, vec3, vec4 } from 'three/tsl'
import { nearestSwatch } from '../shaders/palette-snap.ts'
import { screenPass } from '../owner/screen.ts'
import type { RenderOwner, ShaderSource } from '../contract/types.ts'
import type { filterSteps } from './runner.ts'

export const paletteGrid: ShaderSource = {
  name: 'palette grid',
  features: [],
  parameters: [{ name: 'count', type: 'u32', default: 16 }],
  inputs: [{ name: 'swatches', type: 'vec4', length: { parameter: 'count', base: 0, each: 1, most: 65536 } }],
  build({ input, choice }) {
    const colour = Fn(() => {
      const pixel = screenCoordinate.xy.floor()
      const tile = pixel.div(64).floor()
      const cell = vec3(pixel.mod(64), tile.x.add(tile.y.mul(8)))
      return vec4(nearestSwatch(cell.add(0.5).div(64), input('swatches'), Number(choice.parameters.count)), 1)
    })()
    return { colour }
  },
}

/**
 * Draws the nearest swatch at each cell centre once. The caller owns the resulting texture.
 * @param owner - Renderer that will sample the table.
 * @param step - Open palette filter and parsed settings.
 */
export function paletteTable(owner: RenderOwner, step: ReturnType<typeof filterSteps>[number]) {
  const size = { width: 512, height: 512 }
  const values = step.filter.uniforms(step.settings, { ...size, milliseconds: 0, tick: 0, tickProgress: 0 })
  const swatches = values.subarray(0, -1)
  const parameters = { count: swatches.length / 4 }
  const program = owner.programs.program(paletteGrid, { parameters }, { depth: { test: false, write: false } })
  const table = owner.texture('palette:' + step.id, {
    ...size,
    format: 'rgba8unorm',
    filter: 'nearest',
    use: ['target', 'read'],
  })
  const pass = screenPass(owner.renderer)
  try {
    pass.draw(program, owner.target([table]), { swatches })
    return table
  } catch (error) {
    table.destroy()
    throw error
  } finally {
    pass.destroy()
  }
}
