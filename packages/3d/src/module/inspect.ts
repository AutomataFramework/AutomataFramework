import type { Stage3D } from '../stage/stage.ts'
import { plainLook } from '../look-definition/definition.ts'

type View = { station: string; look: string }
type Scene = {
  stations(id?: string): View[]
  select(view: View): void
  draw(background: boolean): void
  owners: string[]
  figure: string
  lights: number
}

/** Creates an inspection look that counts drawing work. */
export function inspection() {
  let triangles = 0,
    drawCalls = 0,
    near = 0,
    far = 0
  const look = plainLook('inspection', ({ draws: frame, camera: shot }) => {
    near = shot.near ?? 0.1
    far = shot.far ?? 400
    drawCalls = frame.solid.draws.length
    triangles = 0
    for (const { geometry } of frame.solid.draws) {
      const splat = geometry.program?.pass === 'splat'
      triangles += geometry.vertices.length / (splat ? 16 / 2 : 11 * 3)
    }
  })
  function connect(stage: Stage3D, scene: Scene) {
    return {
      stations(id?: string) {
        stage.look(look.name)
        stage.limitPixelRatio(1)
        return scene.stations(id)
      },
      async render(view: View & { offset: number; layers: boolean }) {
        scene.select(view)
        const { width, height } = stage.canvas
        stage.fit(width, height, { left: view.offset, top: 0, width, height })
        if (view.layers) scene.draw(true)
        const background = view.layers ? await stage.readScreen3D() : undefined
        scene.draw(false)
        const image = { width, height, pixels: await stage.readScreen3D() }
        if (!background) return image
        const { owner, depth } = await stage.readTargets3D()
        const linear = Uint8Array.from(depth, (d) => Math.round((255 * near * d) / (far - d * (far - near))))
        const { owners, figure, lights } = scene
        return {
          ...image,
          layers: {
            owners,
            figure,
            lights,
            ownerIds: Uint8Array.from(owner),
            depth: linear,
            background,
            drawCalls,
            triangles,
          },
        }
      },
    }
  }
  return { look, connect }
}
