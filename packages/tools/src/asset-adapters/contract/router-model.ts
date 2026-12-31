import { z } from 'zod'

export const routerCapabilities = ['image', 'model3D', 'pbr', 'hdri', 'sound', 'music'] as const
const formats = { image: ['svg', 'png'], model3D: ['glb'], pbr: ['pbr'], hdri: ['png'], sound: ['wav'], music: ['wav'] }
export const routerModel = z
  .strictObject({
    capability: z.enum(routerCapabilities),
    fal: z
      .string()
      .regex(/^[\w-][\w.-]*(?:\/[\w-][\w.-]*)+$/)
      .exactOptional(),
    replicate: z
      .string()
      .regex(/^[\w-][\w.-]*\/[\w-][\w.-]*$/)
      .exactOptional(),
    priceUsd: z.number().finite().nonnegative(),
    asOf: z.iso.date().exactOptional(),
    output: z.enum(['glb', 'png', 'svg', 'wav', 'pbr']),
  })
  .refine(({ capability, output }) => formats[capability].includes(output))
