import { clipPicture2D, feelTarget, type Renderer, type SimulationView } from '@automataframework/core'
import type { Placed } from '../objects/resolve.ts'
import { drawOnPlane2D, started } from '../renderer/renderer.ts'
import { drawRect2D, drawCircle2D } from './shapes.ts'
import { drawSpriteAt, type SpriteOptions2D } from './sprites.ts'
import { drawText2D } from './text.ts'

type Components = {
  shape2D?: ({ kind: 'circle'; radius: number } | { kind: 'rect'; width: number; height: number }) & { colour?: string }
  label2D?: { text: string; size?: number; align?: 'left' | 'center' | 'right'; colour?: string }
  sprite2D?: SpriteOptions2D & { picture: string }
  clip2D?: { clip: string }
}

function drawObject(renderer: Renderer, simulation: SimulationView, item: Placed) {
  const { shape2D: shape, sprite2D: sprite, label2D: label, clip2D: clip } = item.components as Components
  const at = { ...item.position2D, rotation: (item.rotation * Math.PI) / 180, scale: item.scale }
  if (shape?.kind === 'rect') drawRect2D(renderer, at, shape.width, shape.height, shape.colour)
  if (shape?.kind === 'circle') drawCircle2D(renderer, at, shape.radius, shape.colour)
  const picture = clip ? clipPicture2D(simulation, { id: clip.clip, since: 0 }) : sprite?.picture
  if (picture)
    drawSpriteAt(
      renderer,
      picture,
      {
        ...at,
        feel: renderer.plan.moduleNames.includes('feel')
          ? feelTarget(renderer, `scene2D:${started(renderer).planes.scene?.id}/${item.id}`)
          : undefined,
        rotation: at.rotation + (sprite?.rotation ?? 0),
        scale: at.scale * (sprite?.scale ?? 1),
      },
      sprite ?? {},
    )
  if (label) drawText2D(renderer, label.text, at, { ...label, ...(label.colour && { color: label.colour }) })
}

export function drawObjects(renderer: Renderer, simulation: SimulationView, objects: Placed[]) {
  const live = started(renderer)
  for (const item of objects) {
    if (!item.visible) continue
    const first = live.used
    if (item.components) {
      const draw = () => drawObject(renderer, simulation, item)
      if (item.plane) drawOnPlane2D(renderer, item.plane, draw)
      else draw()
    }
    live.drawn?.(item, first)
  }
}
