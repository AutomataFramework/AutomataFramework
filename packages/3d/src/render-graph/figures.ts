import { attachment } from '../geometry/attachment.ts'
import type { ShaderSource } from '@automataframework/core/render'

const disks = attachment<ShaderSource, ShaderSource>()

export function figureStyle(
  figures: import('./look.ts').FigureShaders,
  look: import('../appearance/types.ts').LookSettings,
) {
  return look.splatFootprint === 'disk' ? { ...figures, splat: diskSplat(figures.splat) } : figures
}

function diskSplat(base: ShaderSource) {
  const held = disks.get(base)
  if (held) return held
  const disk: ShaderSource = {
    ...base,
    name: base.name + ' disk',
    features: [...base.features, 'DISK_FOOTPRINT'],
    build(context) {
      const choice = { ...context.choice, features: [...context.choice.features, 'DISK_FOOTPRINT'] }
      return base.build({ ...context, choice })
    },
  }
  disks.set(base, disk)
  return disk
}
