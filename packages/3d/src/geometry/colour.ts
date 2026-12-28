import { z as schema } from 'zod'

const colour = schema.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #ffa040.')
export function channels3D(color: string) {
  const value = Number.parseInt(colour.parse(color).slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, 1]
}
