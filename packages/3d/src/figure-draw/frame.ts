import type { SimulationHost } from '@automataframework/core'
import { isFigureBatch, type DrawList, type Shot } from '../draw/list.ts'
import { separateCards } from './parts/cards.ts'
import { draws } from './submit.ts'
import { updateFigure } from './api.ts'

export type { CameraView } from '../cameras/camera.ts'
/** Pairs a frame's camera shot with its figure draws. */
export type FrameDraws = { readonly camera: Shot; readonly figures: readonly FigureDraw[] }
/** Identifies a drawn figure and allows its region colours to change. */
export type FigureDraw = {
  readonly figure: string
  readonly layer: number
  readonly layerMask: number
  readonly tag?: object
  readonly regions: Uint8Array | undefined
  setColours(colours: Uint8Array): void
}

export function figureList(list: ReturnType<typeof import('../draw/draw.ts').drawing3D>['list']) {
  return (...args: Parameters<typeof list>) => {
    const frame = list(...args)
    separateCards(frame)
    return frame
  }
}

export function frameDraws3D(own: SimulationHost, frame: DrawList, camera: Shot): FrameDraws {
  const figures: FigureDraw[] = []
  for (const group of [frame.solid, ...frame.faded, ...(frame.late ?? []), { draws: frame.raw ?? [] }]) {
    for (const batch of group.draws) {
      if (!isFigureBatch(batch)) continue
      const { figure, layer, layerMask, tag, regionBuffer: regions } = batch
      figures.push({
        figure,
        layer,
        layerMask,
        regions,
        ...(tag && typeof tag === 'object' ? { tag } : {}),
        setColours: (colors) =>
          updateFigure(own, figure, { part: draws(own).get(figure)!.parts.indexOf(batch.geometry), colors }),
      })
    }
  }
  return { camera, figures }
}
