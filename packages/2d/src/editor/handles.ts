import { distance2D } from '@automataframework/core'
import type { OverlayMark, Place, Rectangle, Renderer, Vector2D } from '@automataframework/core'
import type { Quad } from '@automataframework/core/render'
import { gameArea } from '../camera/projection.ts'
import { started, stage2D } from '../renderer/renderer.ts'

export type Move = (name: string, position2D: Vector2D) => void

function edges(quad: Quad, shift: Vector2D): OverlayMark[] {
  const { x, y, scaleX, scaleY, picture, rotation, layer } = quad
  const cosine = Math.cos(rotation),
    sine = Math.sin(rotation)
  const corners = [0, 1, 3, 2].map((index) => {
    const across = (index & 1 ? 0.5 : -0.5) * picture.width * scaleX
    const down = (index & 2 ? 0.5 : -0.5) * picture.height * scaleY
    return {
      x: x + shift.x + across * cosine - down * sine,
      y: y + shift.y + across * sine + down * cosine,
      z: layer?.depth ?? 0,
    }
  })
  return corners.map((from, index) => ({ type: 'line', from, to: corners[(index + 1) % 4]!, width: 1 }))
}

type Handle = { name: string; centre: Vector2D; origin: Vector2D; scale: Vector2D }
export function handles(renderer: Renderer) {
  const live = started(renderer)
  const { canvas, pixelsPerUnit } = renderer.shared(stage2D)
  const objects = new Map<
    string,
    { origin: Vector2D; centre: Place; quads: Quad[]; parallax: number; plane?: string }
  >()
  const targets: Handle[] = []
  let frame = -1
  live.drawn = (item, first) => {
    if (live.frame !== frame) {
      objects.clear()
      frame = live.frame
    }
    const light = item.components?.light3D as { position3D?: Vector2D } | undefined
    const origin = item.position2D
    const layer = item.plane ? live.planes.layers.get(item.plane) : live.planes.player
    const centre = {
      x: origin.x + (light?.position3D?.x ?? 0) * pixelsPerUnit,
      y: origin.y - (light?.position3D?.y ?? 0) * pixelsPerUnit,
      z: layer?.depth ?? 0,
    }
    objects.set(item.id, {
      origin,
      centre,
      ...(item.plane && { plane: item.plane }),
      quads: live.pool.slice(first, live.used),
      parallax: layer?.parallax ?? 1,
    })
  }
  function outline(project: (point: Place) => Vector2D, game: boolean) {
    return (name: string, area: Rectangle): OverlayMark[] => {
      const item = objects.get(name)
      if (!item || frame !== live.frame) return []
      const main = gameArea(live),
        plane = gameArea(live, item.parallax)
      const shift = game ? { x: main.left - plane.left, y: main.top - plane.top } : { x: 0, y: 0 }
      const centre = { ...item.centre, x: item.centre.x + shift.x, y: item.centre.y + shift.y }
      const at = project(centre)
      const scale = {
        x: project({ ...centre, x: centre.x + 1 }).x - at.x,
        y: project({ ...centre, y: centre.y + 1 }).y - at.y,
      }
      if (at.x >= 0 && at.x < area.width && at.y >= 0 && at.y < area.height)
        targets.push({ name, origin: item.origin, centre: { x: area.left + at.x, y: area.top + at.y }, scale })
      const lines = item.quads.flatMap((quad) => edges(quad, shift))
      return [...lines, { type: 'ring', centre, radius: 5 / scale.y }]
    }
  }
  return {
    shapes: () =>
      Array.from(objects, ([thing, item]) => {
        const corners = item.quads
          .flatMap((quad) => edges(quad, { x: 0, y: 0 }))
          .flatMap((edge) => (edge.type === 'line' ? [edge.from] : []))
        if (!corners.length) corners.push(item.centre)
        const bound = (select: typeof Math.min) => ({
          x: select(...corners.map((point) => point.x)),
          y: select(...corners.map((point) => point.y)),
        })
        return {
          thing,
          label: thing,
          low: bound(Math.min),
          high: bound(Math.max),
          ...(item.plane && { plane: item.plane }),
        }
      }),
    outline,
    begin: () => {
      targets.length = 0
    },
    connect: (move: Move) => drag(canvas, targets, move),
  }
}

function drag(canvas: HTMLCanvasElement, targets: Handle[], move: Move) {
  const controls = new AbortController()
  const options = { signal: controls.signal }
  let held: { handle: Handle; start: PointerEvent } | undefined
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      const box = canvas.getBoundingClientRect()
      const handle = targets.findLast(
        ({ centre }) => distance2D({ x: event.clientX - box.left, y: event.clientY - box.top }, centre) <= 10,
      )
      if (!handle || held) return
      try {
        canvas.setPointerCapture(event.pointerId)
      } catch {
        return
      }
      if (canvas.hasPointerCapture(event.pointerId)) held = { handle, start: event }
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (held?.start.pointerId !== event.pointerId) return
      const {
        start,
        handle: { name, origin, scale },
      } = held
      move(name, {
        x: origin.x + (event.clientX - start.clientX) / scale.x,
        y: origin.y + (event.clientY - start.clientY) / scale.y,
      })
    },
    options,
  )
  function release(event: PointerEvent) {
    if (held?.start.pointerId === event.pointerId) held = undefined
  }
  canvas.addEventListener('pointerup', release, options)
  canvas.addEventListener('pointercancel', release, options)
  canvas.addEventListener('lostpointercapture', release, options)
  return () => controls.abort()
}
