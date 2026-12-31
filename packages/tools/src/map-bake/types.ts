import type { ContentKind, Json } from '@automataframework/core'
import type { z } from 'zod'

export type MapFile = Record<string, Json> & {
  id: string
  level?: string
  picture?: string
  source?: { type: string; geometry?: string }
}

export type MapGeometry = {
  unit: string
  bounds2D: Json
  floors: readonly (Record<string, Json> & { from: number; to: number })[]
}

export type Maps = {
  mapKind: ContentKind
  mapGeometryKind: ContentKind
  mapSchema: z.ZodType<MapFile>
  mapGeometrySchema: z.ZodType<Record<string, Json>>
  resolveMap(
    content: { files: Record<string, Json> },
    item: { map?: string },
    level?: string,
  ): {
    geometry?: MapGeometry
    diagnostic?: string
  }
  geometryOfNavigation(mesh: unknown): MapGeometry
}
