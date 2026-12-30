import { shortLandscape } from '../../camera/src/stage.ts'
import type { Renderer } from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { camera, createRenderTexture, drawBox, drawSprite3D, releaseView, renderView } from '@automataframework/3d'

export async function securityMonitor(canvas: HTMLCanvasElement) {
  const owner = await openRenderOwner(canvas)
  let screen: ReturnType<typeof createRenderTexture> | undefined
  let pan = 0
  return {
    place(renderer: Renderer, active: boolean, seconds: number, aspect: number) {
      if (!active) {
        if (screen) releaseView(owner, screen)
        screen = undefined
        return
      }
      screen ??= createRenderTexture(owner, 'Bay camera', { width: 256, height: 144, colour: 'rgba8unorm' })
      pan = 0.7 * Math.sin(seconds)
      const position3D = { x: 4.5, y: 1.45, z: 2 }
      const scale3D = { x: 2.72, y: 1.6, z: 0.12 }
      const fieldOfView = 42
      const target3D = { ...position3D }
      let distance = Math.max(3.35, 3.9 / aspect)
      if (shortLandscape()) {
        // Leave room for the stick on the left and the six-button arc on the right.
        const left = 120,
          right = 296
        const width = Math.max(canvas.clientWidth / 4, canvas.clientWidth - left - right)
        const focalLength = canvas.clientHeight / (2 * Math.tan((fieldOfView * Math.PI) / 360))
        distance = Math.max(distance, scale3D.z / 2 + (scale3D.x * focalLength) / width)
        target3D.x += ((right - left) * distance) / (2 * focalLength)
      }
      camera(renderer, {
        position3D: { ...target3D, z: position3D.z + distance },
        target3D,
        fieldOfView,
      })
      drawBox(renderer, { position3D, scale3D, color: '#19232d' })
      drawBox(renderer, {
        position3D: { ...position3D, y: 0.33 },
        scale3D: { x: 0.32, y: 0.66, z: 0.18 },
        color: '#313b45',
      })
      drawSprite3D(renderer, screen, { position3D: { ...position3D, z: 2.07 }, shading: 'raw', owner: 60002 })
    },
    draw() {
      if (!screen) return
      renderView(owner, screen, {
        camera: {
          position3D: { x: 1.65, y: 2.5, z: -2.8 },
          target3D: { x: 4.5 + pan, y: 1, z: -0.62 },
          projection: { type: 'perspective', fieldOfView: 42 },
          near: 0.1,
          far: 100,
        },
      })
    },
  }
}
