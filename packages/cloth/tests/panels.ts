import { boneRows, type SecondaryFigure } from '@automataframework/3d'
import type { ClothSheet } from '../index.ts'
import { pose, rig } from '../../3d/tests/features/figure-live/parts.ts'

export const bones = boneRows([0], pose.matrices)
export const skirt: ClothSheet = {
  panel: 'skirt',
  columns: 5,
  rows: 4,
  stiffness: 0.85,
  damping: 0.1,
  wind: 1,
  pinned: 'top',
}
export const flag: ClothSheet = { ...skirt, panel: 'flag', pinned: 'left' }
export function figure(sheet: ClothSheet, owner = 1): SecondaryFigure {
  return {
    owner,
    rig,
    order: [0],
    chains: [],
    colliders: [],
    lessMotion: false,
    springs: Array.from({ length: sheet.rows * sheet.columns }, (_, i) => {
      const x = i % sheet.columns,
        y = Math.floor(i / sheet.columns)
      const angle = (x / (sheet.columns - 1)) * Math.PI,
        radius = 0.2 + y * 0.04
      return {
        kind: 'spring',
        panel: sheet.panel,
        parent: -1,
        pinned: false,
        region: 'hem',
        position:
          sheet.panel === 'flag'
            ? [x * 0.1, -y * 0.1, 0]
            : [radius * Math.cos(angle), -y * 0.1, radius * Math.sin(angle)],
        joints: [0, 0, 0, 0],
        weights: [1, 0, 0, 0],
      }
    }),
  }
}
