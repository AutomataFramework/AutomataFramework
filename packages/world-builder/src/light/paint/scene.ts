import { paintedLightStroke } from '@automataframework/3d/scene'
import { uniqueIds } from '@automataframework/core'
import { z } from 'zod'
import { windows } from '../portals/portals.ts'
import { projectScene } from '../../asset-scene/scene.ts'

const scenePaint = z.object({ paintedLight: paintedLightStroke.array().max(4096).superRefine(uniqueIds).optional() })

export function sceneLighting(cwd: string, plan: string, source = projectScene(cwd, plan)) {
  const paintedLight = scenePaint.parse(source?.scene ?? {}).paintedLight
  const portals = source && windows(source.componentObjects('lightPortal3D').pieces)
  return { paintedLight, ...(portals?.length && { portals }) }
}
