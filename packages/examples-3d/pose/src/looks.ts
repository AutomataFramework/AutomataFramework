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
  const modern = modernLook3D({ lessMotion: () => !!motionLevel(), ...settings })
  const begin = openStage3D({ looks: [vintage, modern, ...extra], scene })
  let stage: Awaited<ReturnType<typeof begin>>, active: string
  async function open(options: Parameters<typeof begin>[0]) {
    active = new URLSearchParams(location.search).get('look') || options.manifest.look3D || 'vintage'
    stage = await begin(options)
    const select = stage.look
    stage.look = (name) => {
      select(name)
      active = name
    }
    stage.hud = () => ({ look: active })
    return stage
  }
  function toggle() {
    if (wasPressed('switch-look')) stage.look(active === 'modern' ? 'vintage' : 'modern')
    vintage.update({ lessMotion: !!motionLevel() })
  }
  return Object.assign(open, { toggle, modern, active: () => active })
}
