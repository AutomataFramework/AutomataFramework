import type { DeepReadonly, Rectangle, Vector2D, Vector3D } from '@automataframework/core'
import type { Quad } from '@automataframework/core/render'
import type { Camera2D } from '../scene/cameras.ts'
import type { Scene2D } from '../scene/scene.ts'

export function stageUnits(pixelsPerUnit: number) {
  if (!Number.isFinite(pixelsPerUnit) || pixelsPerUnit <= 0)
    throw RangeError('Give pixelsPerUnit a positive finite value.')
  return {
    pixelsPerUnit,
    stageToWorld({ x, y }: Vector2D, depth = 0): Vector3D {
      return { x: x / pixelsPerUnit, y: -y / pixelsPerUnit, z: depth }
    },
    worldToStage({ x, y }: Vector3D): Vector2D {
      return { x: x * pixelsPerUnit, y: -y * pixelsPerUnit }
    },
  }
}

export function sortLayers(scene?: DeepReadonly<Scene2D>) {
  const planes = scene?.planes ?? []
  const colour = scene?.hazeColour
  const rgb = colour && [1, 3, 5].map((start) => parseInt(colour.slice(start, start + 2), 16) / 255)
  const player = planes.findIndex((plane) => plane.parallax === 1)
  const front = planes.findIndex((plane) => plane.parallax > 1)
  const origin = player >= 0 ? player : (front < 0 ? planes.length : front) - 0.5
  const layers = new Map<string, NonNullable<Quad['layer']> & { parallax: number }>()
  for (const [index, plane] of planes.entries()) {
    layers.set(plane.id, {
      order: index - origin,
      parallax: plane.parallax,
      castsShadow: plane.castsShadow,
      receivesLight: plane.receivesLight,
      depth: plane.depth ?? plane.parallax - 1,
      ...(rgb && plane.haze ? { haze: [...rgb, plane.haze] } : {}),
    })
  }
  return { scene, layers, player: layers.get(planes[player]?.id ?? '') }
}

export type PictureView = {
  area: Rectangle
  matrix: readonly number[] | ((layer: Quad['layer']) => readonly number[])
  depth?: boolean
}

export function flatView(area: Rectangle) {
  const { left, top, width, height } = area
  // Only a layers pane sees z. In the game, draw order wins even outside the clip depth range.
  return {
    area,
    matrix: [
      2 / width,
      0,
      0,
      0,
      0,
      -2 / height,
      0,
      0,
      0,
      0,
      0,
      0,
      -1 - (2 * left) / width,
      1 + (2 * top) / height,
      0,
      1,
    ],
  }
}

type StageView = {
  width: number
  height: number
  area: Rectangle
  pixelArt: boolean
  camera?: Camera2D | undefined
  planes: ReturnType<typeof sortLayers>
}

export function gameArea(stage: StageView, parallax = 1): Rectangle {
  const { camera, area, width, height, pixelArt } = stage
  if (!camera) return area
  const { position2D, zoom } = camera
  const shift = (at: number, size: number) => {
    const offset = (at - size / 2) * parallax * zoom
    return pixelArt ? Math.round(offset) : offset
  }
  return {
    left: width / 2 + (area.left - width / 2 + shift(position2D.x, width)) / zoom,
    top: height / 2 + (area.top - height / 2 + shift(position2D.y, height)) / zoom,
    width: area.width / zoom,
    height: area.height / zoom,
  }
}

export function gameView(stage: StageView): PictureView {
  const main = flatView(gameArea(stage))
  if (!stage.camera || !stage.planes.layers.size) return main
  const matrices = new Map<number, readonly number[]>()
  for (const layer of stage.planes.layers.values())
    matrices.set(layer.order, flatView(gameArea(stage, layer.parallax)).matrix)
  return { area: main.area, matrix: (layer) => (layer ? (matrices.get(layer.order) ?? main.matrix) : main.matrix) }
}
