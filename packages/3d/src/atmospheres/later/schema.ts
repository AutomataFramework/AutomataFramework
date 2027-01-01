import { field, sceneFields } from '@automataframework/core'
import { z } from 'zod'

const share = z.number().min(0).max(1)
const forward = share.max(0.99)
const metres = (label: string) => field(z.number().positive(), { label, unit: 'metre' })
const fraction = (label: string) => field(share, { label, unit: 'share' })

export const fogFields = {
  scatter: field(share.default(0), { label: 'Fog scattering', unit: 'share' }),
  forward: field(forward.default(0), { label: 'Forward scattering', unit: 'share' }),
  reach: field(z.number().positive().max(2000).default(160), { label: 'Fog reach', unit: 'metre' }),
}
const scattering = z.strictObject({
  rayleigh: field(sceneFields.linear, {
    label: 'Rayleigh scattering',
    unitless: 'Linear RGB per kilometre',
    control: 'vector3D',
  }),
  mie: field(share, { label: 'Mie scattering', unitless: 'Per kilometre' }),
  mieDirection: field(forward, { label: 'Mie forward scattering', unit: 'share' }),
  ozone: fraction('Ozone'),
  ground: field(sceneFields.linear, { label: 'Ground', unitless: 'Linear RGB', control: 'vector3D' }),
})
const clock = z.strictObject({
  latitude: field(z.number().min(-90).max(90), { label: 'Latitude', unit: 'degree' }),
  day: field(z.int().min(1).max(365), { label: 'Day of year', unit: 'count' }),
  north: field(z.number().min(0).max(360), { label: 'North from positive Z', unit: 'degree' }),
})
const clouds = z.strictObject({
  cover: fraction('Cloud cover'),
  base: metres('Cloud base'),
  thickness: metres('Cloud thickness'),
  density: fraction('Cloud density'),
  shadow: fraction('Cloud shadow'),
})
const assetPath = sceneFields.id.or(z.string().regex(/^(?:[\w-]+\/)*[\w-][\w.-]*\.(hdr|exr)$/i))
export const atmosphereFields = {
  environment: field(
    z
      .strictObject({
        map: field(assetPath, { label: 'Panorama' }),
        strength: field(z.number().min(0).max(16).default(1), { label: 'Strength', unitless: 'Light multiplier' }),
        turn: field(z.number().min(0).max(360).default(0), { label: 'Turn', unit: 'degree' }),
      })
      .optional(),
    { label: 'Environment map' },
  ),
  scattering: field(scattering.optional(), { label: 'Atmospheric scattering' }),
  clock: field(clock.optional(), { label: 'Solar clock' }),
  clouds: field(clouds.optional(), { label: 'Clouds' }),
  snow: field(share.optional(), { label: 'Snow', unit: 'share' }),
  wetness: field(share.optional(), { label: 'Wetness', unit: 'share' }),
}
export type AtmosphereFields = z.input<z.ZodObject<typeof atmosphereFields>>
export type FogFields = z.input<z.ZodObject<typeof fogFields>>
