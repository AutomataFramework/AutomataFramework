import { drawSprite2D } from '@automataframework/2d'
import { drawOccluder2D } from '@automataframework/2d/light'
import { type Renderer, cosine, seededRandom, sine } from '@automataframework/core'
import { glade } from './things.ts'

// The garden never changes, so it is laid out once from its own seed and kept out of the saved game.
const roll = seededRandom(20261230)
const between = (least: number, most: number) => least + roll() * (most - least)
const place = (angle: number, reach: number) => ({
  x: glade.middle.x + cosine(angle) * reach,
  y: glade.middle.y + sine(angle) * reach,
})

const plants = Array.from({ length: 150 }, () => ({
  id: ['tuft', 'tuft', 'tuft', 'tuft', 'tuft', 'flower', 'flower', 'stone'][Math.floor(roll() * 8)]!,
  at: place(between(0, Math.PI * 2), 46 + 134 * Math.sqrt(roll())),
  scale: between(0.7, 1.15),
  flipX: roll() < 0.5,
}))

/** Rings of trees. */
const trees = [224, 262, 304, 362, 424, 490].flatMap((reach, ring) => {
  const count = Math.round((reach * Math.PI * 2) / 58)
  return Array.from({ length: count }, (_, index) => ({
    id: ['tree', 'tree-2', 'tree-3'][Math.floor(roll() * 3)]!,
    at: place(((index + (ring % 2) / 2 + between(-0.2, 0.2)) / count) * Math.PI * 2, reach + between(-9, 9)),
    scale: between(0.85, 1.15) * (1 + ring * 0.08),
    rotation: between(-0.4, 0.4),
  }))
})

/** Stones block light, so their shadows swing as the ember flies past. */
const stoneEdge = {
  polygon: [
    { x: -4.5, y: -1 },
    { x: -2, y: -5 },
    { x: 3, y: -5 },
    { x: 5, y: -1 },
    { x: 0, y: 1 },
  ],
  litInside: true,
}

export function drawGround(renderer: Renderer) {
  drawSprite2D(renderer, 'ground', { x: glade.middle.x, y: glade.middle.y }, { pivot: [0.5, 0.5], filter: 'linear' })
  for (const { id, at, scale, flipX } of plants) {
    drawSprite2D(renderer, id, at, { pivot: [0.5, 0.85], pixelsPerUnit: 4, scale, flipX, filter: 'linear' })
    if (id === 'stone') drawOccluder2D(renderer, stoneEdge, at)
  }
}

export function drawTrees(renderer: Renderer) {
  for (const { id, at, scale, rotation } of trees)
    drawSprite2D(renderer, id, at, { pivot: [0.5, 0.5], pixelsPerUnit: 2.7, scale, rotation, filter: 'linear' })
}
