import { origin3D } from '../../figure-draw/render/shared.ts'
import { cross3D, dot3D, normalize3D, subtract3D } from '@automataframework/core'
import type { DrawList3D, Shot3D } from '../../draw/list.ts'
import { compareSprites, joinSprites, spriteBatch } from '../../sprites/batch.ts'
import type { Batch3D } from '../../geometry/batches.ts'

export function spriteView(draws: DrawList3D, shot: Shot3D) {
  const eye = shot.position3D
  const back = normalize3D(subtract3D(eye, shot.target3D))
  const right = normalize3D(cross3D(shot.up3D ?? { x: 0, y: 1, z: 0 }, back))
  const up = cross3D(back, right)
  const view = new Float32Array([
    right.x,
    right.y,
    right.z,
    0,
    up.x,
    up.y,
    up.z,
    0,
    back.x,
    back.y,
    back.z,
    0,
    eye.x,
    eye.y,
    eye.z,
    1,
  ])
  function bind(batch: Batch3D) {
    const cards = spriteBatch.get(batch)
    if (cards) cards.view = view
    return cards
  }
  for (const batch of draws.solid.draws) bind(batch)
  const depth = (batch: Batch3D) => {
    const centre = spriteBatch.get(batch)?.items[0]!.sprite.position3D ?? origin3D(draws.projection, batch)
    return dot3D(subtract3D(eye, centre), back)
  }
  if (draws.raw) displayRuns(draws.raw, bind, depth)
  const clear = draws.faded
  for (const group of clear) {
    const batch = group.draws[0]
    if (batch) {
      bind(batch)
      group.distance = depth(batch)
    }
  }
  clear.sort((a, b) => compareSprites(a.draws[0], b.draws[0]) || b.distance - a.distance)
  let count = 0
  for (const group of clear) {
    const next = group.draws[0]
    if (!next || !joinSprites(clear[count - 1]?.draws[0], next)) clear[count++] = group
  }
  clear.length = count
}

// A raw mesh or solid card fixes a boundary in display order. Only clear cards between boundaries sort.
function displayRuns(batches: Batch3D[], bind: (batch: Batch3D) => void, depth: (batch: Batch3D) => number) {
  let count = 0
  function append(batch: Batch3D) {
    bind(batch)
    if (!joinSprites(batches[count - 1], batch)) batches[count++] = batch
  }
  for (let start = 0; start < batches.length;) {
    let end = start
    while (end < batches.length && spriteBatch.get(batches[end]!)?.blend) end++
    if (end === start) append(batches[start++]!)
    else {
      const run = batches.slice(start, end)
      run.sort((left, right) => compareSprites(left, right) || depth(right) - depth(left))
      for (const batch of run) append(batch)
      start = end
    }
  }
  batches.length = count
}
