import { nearWalk } from '../../fixtures/splats/near-walk.ts'
import { hostOf } from '@automataframework/core'
import { playFixture } from '../../lib/play.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import type { Shot } from '../../../src/cameras/camera.ts'
import { camera, drawModel } from '../../../src/index.ts'
import { mixed, scene, type Choice } from './fixture.ts'
let stage: Awaited<ReturnType<typeof playFixture<number>>> | undefined
function encode(data: Uint8Array | Uint16Array | Float32Array) {
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength).toBase64()
}
async function render(front: boolean, choice: Choice) {
  stage?.release()
  stage = await playFixture(scene(front), { manifest: { ...mixed(choice), look3D: 'plain' } })
  stage.pause()
  stage.limitPixelRatio(1)
  stage.fit(320, 180)
  stage.drawNow()
  const { depth, colour, owner } = await stage.readTargets3D()
  return {
    backend: stage.rendererName3D(),
    depth: encode(depth),
    colour: encode(colour),
    owner: encode(owner),
  }
}
async function footprint() {
  stage?.release()
  const position3D = { x: 0, y: 0, z: -0.10048 }
  const game = scene(false)
  const shot: Shot = { position3D: { x: 0, y: 0, z: 0 }, target3D: { x: 0, y: 0, z: -1 }, near: 0.1 }
  const scale3D = { x: 1, y: 1, z: 1 }
  game.draw = (state) => {
    const own = hostOf(state)
    camera(fixtureRenderer(own), shot)
    drawModel(fixtureRenderer(own), 'statue', { position3D, scale3D, owner: 82 })
  }
  const probe = await playFixture(game, { manifest: { ...mixed('splat'), look3D: 'plain' } })
  probe.pause()
  probe.limitPixelRatio(1)
  probe.fit(320, 180)
  async function count(x: number, z: number) {
    Object.assign(position3D, { x, z })
    probe.drawNow()
    const { owner } = await probe.readTargets3D()
    return owner.filter((id) => id === 82).length / owner.length
  }
  async function capture() {
    probe.drawNow()
    return probe.readTargets3D()
  }
  async function walk() {
    shot.near = nearWalk.near
    // The fixture GLB has a 4 cm depth axis. Keep the horizontal axis against the cap throughout the walk.
    Object.assign(scale3D, { x: 4, z: nearWalk.scaleZ / 0.04 })
    position3D.z = 0
    const opacity: number[] = []
    let previous: Uint8Array | undefined
    let pixelDelta = 0
    let cellDelta = 0
    for (let frame = 0; frame <= 5; frame++) {
      shot.position3D.z = nearWalk.distance(frame)
      // oxlint-disable-next-line no-await-in-loop -- read the frame before moving the camera.
      const { owner, colour, width, height } = await capture()
      let covered = 0
      for (let y = 88; y < 92; y++) for (let x = 160; x < 164; x++) if (owner[y * width + x] === 82) covered++
      opacity.push(covered / 16)
      if (previous) {
        // Resolve one 4 by 4 ordered coverage cell, and also bound the individual RGB samples.
        for (let row = 0; row < height; row += 4)
          for (let column = 0; column < width; column += 4)
            for (let channel = 0; channel < 3; channel++) {
              let total = 0
              for (let y = row; y < row + 4; y++)
                for (let x = column; x < column + 4; x++) {
                  const offset = (y * width + x) * 4 + channel
                  const change = colour[offset]! - previous[offset]!
                  pixelDelta = Math.max(pixelDelta, Math.abs(change))
                  total += change
                }
              cellDelta = Math.max(cellDelta, Math.abs(total) / 16)
            }
      }
      previous = colour
    }
    return { opacity, pixelDelta, cellDelta }
  }
  async function pan() {
    const distance = 0.3
    const radii: number[] = []
    shot.position3D.z = distance
    shot.fieldOfView = 90
    for (let pixel = 224; pixel <= 400; pixel += 8) {
      const x = ((160 - pixel) * distance) / 90
      shot.position3D.x = shot.target3D.x = x
      // oxlint-disable-next-line no-await-in-loop -- each read uses the next camera pose.
      const { owner, width } = await capture()
      const left = owner.subarray(90 * width, 91 * width).indexOf(82)
      radii.push(left < 0 ? 0 : (pixel - left) / 160)
    }
    return radii
  }
  try {
    const counts = {
      near: await count(0, -0.10048),
      behind: await count(0, 0.5),
      outside: await count(0.24, -0.2),
      close: await count(0, -0.18),
      partial: await count(0, -0.13),
    }
    const motion = await walk()
    const radii = await pan()
    shot.projection = { type: 'orthographic', height: 2 }
    Object.assign(shot.position3D, { x: 0, z: 3 })
    shot.target3D.x = 0
    const whole = await capture()
    shot.near = 2
    const clipped = await capture()
    return {
      ...counts,
      ...motion,
      radii,
      whole: whole.owner.filter((id) => id === 82).length,
      unchanged: whole.owner.every((id, i) => id === clipped.owner[i]),
    }
  } finally {
    probe.release()
  }
}
Object.assign(window, { renderMixed: render, footprint })
export type Footprint = typeof footprint
export type RenderMixed = typeof render
