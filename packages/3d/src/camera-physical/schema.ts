import { field, sceneFields } from '@automataframework/core'
import { z } from 'zod'

const physical = z.strictObject({
  aperture: field(z.number().min(0.5).max(128), { label: 'Aperture', unitless: 'F-number' }),
  shutter: field(
    z
      .number()
      .min(1 / 32000)
      .max(60),
    { label: 'Shutter', unit: 'second' },
  ),
  sensitivity: field(z.number().min(1).max(819200), { label: 'Sensitivity', unitless: 'ISO' }),
})
/** Aperture as an f-number, shutter time in seconds and sensitivity in ISO. */
export type PhysicalCamera = z.output<typeof physical>
export const cameraFields = {
  physical: field(physical.optional(), { label: 'Physical camera' }),
  atmosphere: field(sceneFields.id.optional(), {
    label: 'Atmosphere',
    reference: 'atmosphere3D',
    control: 'reference',
  }),
}
export type CameraPresentation = {
  readonly physical?: PhysicalCamera | undefined
  readonly atmosphere?: string | undefined
}
export function presentation({ physical: lens, atmosphere }: CameraPresentation): CameraPresentation {
  return { ...(lens && { physical: lens }), ...(atmosphere && { atmosphere }) }
}
