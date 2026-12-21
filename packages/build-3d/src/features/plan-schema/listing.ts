import { z } from 'zod'
export const listing = z.object({
  assets: z.array(z.object({ id: z.string(), class: z.string().optional() })).optional(),
  content: z.array(z.object({ id: z.string(), kind: z.string(), path: z.string() })),
})
export function pictureClasses(assets?: { id: string; class?: string | undefined }[]) {
  return Object.fromEntries((assets ?? []).map((item) => [item.id, item.class ?? '']))
}
