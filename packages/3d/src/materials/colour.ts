import { clamp, field, type ContentPath, type ContentProblem } from '@automataframework/core'
import { z } from 'zod'

export type LinearColour3D = readonly [number, number, number]
export const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
export const hex = z.string().regex(/^#[\da-fA-F]{6}$/)
const channel = z.number().nonnegative()
export const linear = z.tuple([channel, channel, channel])
export const colourFields = {
  colour: field(hex, { label: 'Colour', control: 'colour' }),
  linearColour: field(linear.optional(), { label: 'Exact colour', unitless: 'Linear RGB', control: 'vector3D' }),
}

export function channels(colour: string): LinearColour3D {
  const byte = (index: number) => Number.parseInt(colour.slice(index, index + 2), 16) / 255
  return [byte(1), byte(3), byte(5)]
}

export function temperature(kelvin: number): LinearColour3D {
  const t = clamp(kelvin / 100, 10, 400)
  const red = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332
  const green = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04
  return [red / 255, green / 255, blue / 255]
}

function swatch(exact: LinearColour3D) {
  return (
    '#' +
    exact
      .map((value) =>
        Math.round(255 * clamp(value))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

export function checkSwatch(
  file: string,
  path: ContentPath,
  preview: string | undefined,
  exact: LinearColour3D | undefined,
): ContentProblem[] {
  if (!exact) return []
  const replacement = swatch(exact)
  if (preview?.toLowerCase() === replacement) return []
  return [
    {
      file,
      path,
      message: `The ${String(path.at(-1))} preview should be ${replacement}.`,
      fix: 'Run `automata check --write` to update the preview.',
      replacement,
    },
  ]
}
