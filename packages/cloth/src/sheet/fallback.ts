import { velocity, type Wind } from '../components/wind.ts'
import { rowResponse } from '../sheet-step/grade.ts'
import { scale3D } from '@automataframework/core'
import type { BoneRows, SecondaryFigure } from '@automataframework/3d'
import type { ClothSheet } from '../components/sheet.ts'
import { sheetColliders } from '../components/pose.ts'
import { actor } from '../chains/springbone.ts'

export function panelRows(figure: SecondaryFigure, sheet: ClothSheet) {
  const { columns, rows, panel } = sheet
  const indices = figure.springs.flatMap((spring, index) => (spring.panel === panel ? [index] : []))
  if (
    !panel ||
    ![columns, rows].every((n) => Number.isInteger(n) && n >= 2 && n <= 32) ||
    indices.length !== columns * rows ||
    ![sheet.stiffness, sheet.damping, sheet.wind].every(Number.isFinite) ||
    !['top', 'bottom', 'left', 'right'].includes(sheet.pinned)
  )
    throw RangeError('Invalid cloth sheet grid for panel ' + panel)
  return indices
}

export function pinned(sheet: ClothSheet, index: number) {
  const { columns, rows } = sheet
  switch (sheet.pinned) {
    case 'top':
      return index < columns
    case 'bottom':
      return index >= columns * (rows - 1)
    case 'left':
      return index % columns === 0
    case 'right':
      return index % columns === columns - 1
  }
}

export function fallback(figure: SecondaryFigure, sheet: ClothSheet, indices: number[]) {
  const { columns, rows, pinned: edge } = sheet
  const vertical = edge === 'top' || edge === 'bottom'
  const stride = vertical ? columns : rows
  const order = indices.map((_, i) => {
    const along = i % stride,
      depth = Math.floor(i / stride)
    const across = edge === 'bottom' || edge === 'right' ? indices.length / stride - depth - 1 : depth
    return indices[vertical ? across * columns + along : along * columns + across]!
  })
  const springs = order.map((index, i) => ({
    ...figure.springs[index]!,
    pinned: i < stride,
    parent: i < stride ? -1 : i - stride,
  }))
  const panel = { ...figure, springs, chains: [] }
  const chains = actor(panel, (index) => rowResponse(sheet, Math.floor(index / stride), order.length / stride))
  const packed = new Float32Array(order.length * 3)
  return {
    count: chains.count,
    step(
      bones: BoneRows,
      tick: number,
      offsets: Float32Array,
      wind: Wind,
      quiet: boolean,
      objects: SecondaryFigure['colliders'],
    ) {
      const surfaces = sheetColliders(figure, bones, objects)
      chains.step(bones, tick, packed, (next) => scale3D(velocity(wind(next)), sheet.wind), quiet, surfaces)
      order.forEach((row, i) => offsets.set(packed.subarray(i * 3, i * 3 + 3), row * 3))
    },
  }
}
