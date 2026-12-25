import type { SimulationHost, Projection } from '@automataframework/core'
import { isFigureBatch3D, type DrawList3D, type Shot3D } from '../draw/list.ts'
import { draws } from './submit.ts'
import { updateFigure3D } from './api.ts'

export type CameraView3D = Readonly<Omit<Shot3D, 'fieldOfView' | 'near' | 'far'>> & {
  readonly projection: Projection
  readonly near: number
  readonly far: number
}
export type FrameDraws3D = { readonly camera: Shot3D; readonly figures: readonly FigureDraw3D[] }
export type FigureDraw3D = {
  readonly figure: string
  readonly layer: number
  readonly layerMask: number
  readonly tag?: object
  readonly regions: Uint8Array | undefined
  setColours(colours: Uint8Array): void
}

export function frameDraws3D(own: SimulationHost, frame: DrawList3D, camera: Shot3D): FrameDraws3D {
  const figures: FigureDraw3D[] = []
  for (const group of [frame.solid, ...frame.faded, { draws: frame.raw ?? [] }]) {
    for (const batch of group.draws) {
      if (!isFigureBatch3D(batch)) continue
      const { figure, layer, layerMask, tag, regionBuffer: regions } = batch
      figures.push({
        figure,
        layer,
        layerMask,
        regions,
        ...(tag && typeof tag === 'object' ? { tag } : {}),
        setColours: (colors) =>
          updateFigure3D(own, figure, { part: draws(own).get(figure)!.parts.indexOf(batch.geometry), colors }),
      })
    }
  }
  return { camera, figures }
}
