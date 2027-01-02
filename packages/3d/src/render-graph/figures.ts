import { attachment } from '../geometry/attachment.ts'
import type { ShaderSource } from '@automataframework/core/render'

const disks = attachment<ShaderSource, ShaderSource>()

export function figureStyle(
  figures: import('./look.ts').FigureShaders,
  look: import('../appearance/types.ts').LookSettings,
) {
  return look.splatFootprint === 'disk' ? { ...figures, splat: diskSplat(figures.splat) } : figures
}

function diskFeatures(features: readonly string[]) {
  const first = features.indexOf('DISK_FOOTPRINT')
  if (first < 0) return [...features, 'DISK_FOOTPRINT']
  if (first === features.lastIndexOf('DISK_FOOTPRINT')) return features
  return features.filter((feature, index) => feature !== 'DISK_FOOTPRINT' || index === first)
}

function diskSplat(base: ShaderSource) {
  const held = disks.get(base)
  if (held) return held
  const disk: ShaderSource = {
    ...base,
    name: base.name + ' disk',
    get inputs() {
      return base.inputs
    },
    get features() {
      return diskFeatures(base.features)
    },
    build(context) {
      const choice = { ...context.choice, features: diskFeatures(context.choice.features) }
      return base.build({ ...context, choice })
    },
  }
  disks.set(base, disk)
  return disk
}
