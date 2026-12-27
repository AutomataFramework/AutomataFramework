import { clipPicture2D, feelTarget, type Renderer, type SimulationView } from '@automataframework/core'
import { drawGroup2D, copyBackBuffer2D } from './group.ts'
import type { Group2D, BackBuffer2D } from '../composition/types.ts'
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
  const groups = new Map<string, Placed[]>()
  const parents = new Map<string, string>()
  for (const item of objects) {
    if (item.parent) parents.set(item.id, item.parent)
    if (item.components?.group2D) groups.set(item.id, [])
  }
  function visit(item: Placed) {
    if (!item.visible) return
    live.beforeObject?.(item)
    const first = live.used
    if (item.components) {
      const draw = () => {
        const { group2D, backBuffer2D } = item.components as { group2D?: Group2D; backBuffer2D?: BackBuffer2D }
        if (backBuffer2D) copyBackBuffer2D(renderer, backBuffer2D)
        drawObject(renderer, simulation, item)
        if (group2D) drawGroup2D(renderer, group2D, () => groups.get(item.id)!.forEach(visit))
      }
      if (item.plane) drawOnPlane2D(renderer, item.plane, draw)
      else draw()
    }
    live.drawn?.(item, first)
  }
  if (!groups.size) return objects.forEach(visit)
  const roots: Placed[] = []
  for (const item of objects) {
    let parent = item.parent
    while (parent && !groups.has(parent)) parent = parents.get(parent)
    const list = parent ? groups.get(parent)! : roots
    list.push(item)
  }
  roots.forEach(visit)
}
