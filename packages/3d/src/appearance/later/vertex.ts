import { field } from '@automataframework/core'
import { z } from 'zod'

export const vertexLight = field(z.enum(['off', 'lamps', 'painted', 'both']).default('off'), {
  label: 'Vertex light',
})
export type VertexLight = z.infer<typeof vertexLight>
