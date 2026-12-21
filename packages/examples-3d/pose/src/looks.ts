import { wasPressed, motionLevel } from '@automataframework/core'
import { openStage3D, type BuiltScene3D, type FramePipeline3D } from '@automataframework/3d'
import { modernLook3D, type ModernLookOptions3D } from '@automataframework/modern-3d'
import type { vintageLook3D } from '@automataframework/vintage-3d'

export function bothLooks(
  vintage: ReturnType<typeof vintageLook3D>,
  scene: BuiltScene3D | null,
  settings: ModernLookOptions3D,
  ...extra: FramePipeline3D[]
) {
  const modern = modernLook3D(settings)
  const begin = openStage3D({ looks: [vintage, modern, ...extra], scene })
  let stage: Awaited<ReturnType<typeof begin>>
  let custom: string | undefined
  const active = () => custom ?? (stage.look3D().lighting === 'retro' ? 'vintage' : 'modern')
  async function open(options: Parameters<typeof begin>[0]) {
    stage = await begin(options)
    const select = stage.look
    const requested = new URLSearchParams(location.search).get('look') || options.manifest.look3D
    if (typeof requested === 'string' && !['modern', 'vintage'].includes(requested)) custom = requested
    stage.look = (name) => {
      select(name)
      custom = ['modern', 'vintage'].includes(name) ? undefined : name
    }
    stage.hud = () => ({ look: active() })
    return stage
  }
  function toggle() {
    const switched = wasPressed('switch-look')
    if (switched) {
      stage.setLook3D(active() === 'modern' ? 'vintage' : 'modern')
      custom = undefined
    }
    const lessMotion = !!motionLevel()
    if (!custom && stage.look3D().lessMotion !== lessMotion) stage.setLook3D({ lessMotion })
    return switched ? active() : undefined
  }
  return Object.assign(open, { toggle, modern, active })
}
