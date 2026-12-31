import { paintedLightStroke } from '@automataframework/3d/scene'
import { uniqueIds } from '@automataframework/core'
import { z } from 'zod'
import { projectScene } from '../../asset-settings/scene.ts'

const scenePaint = z.object({ paintedLight: paintedLightStroke.array().max(4096).superRefine(uniqueIds).optional() })

export function sceneStrokes(cwd: string, plan: string, source = projectScene(cwd, plan)) {
  return scenePaint.parse(source?.scene ?? {}).paintedLight
}
