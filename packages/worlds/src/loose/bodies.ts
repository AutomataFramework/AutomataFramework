import { add3D, particlesAt3D, rendererHost, ticksPerSecond } from '@automataframework/core'
import type { Emitter, Quaternion, Renderer, Vector3D } from '@automataframework/core'
import { compose, multiply, type detach, type Matrix4 } from '@automataframework/3d/scene'

export type Pose = { position3D: Vector3D; rotation3D: Quaternion }
export type Chunk = Omit<ReturnType<typeof detach>, 'sockets' | 'id' | 'scale3D'> & { figure: string }
const looseDrawing = Symbol.for('@automataframework/3d/loose')
type FigurePose = { root: number[]; matrices: number[] }
type FigureOptions = { looseRegions: Uint32Array; owner: number }
type BoxPlacement = { position3D: Vector3D; scale3D: Vector3D; color: string; material?: string }
type DrawFigure = (renderer: Renderer, figure: string, pose: FigurePose, options: FigureOptions) => void
type DrawBox = (renderer: Renderer, placement: BoxPlacement) => void
type Drawing = { drawFigure: DrawFigure; drawBox: DrawBox }
const dust: Emitter = {
  kind: 'emitter',
  format: 1,
  id: 'dust',
  seed: 1,
  count: 8,
  life: 0.3,
  size: 0.035,
  speed: { least: 0.4, most: 1.6 },
  spread: 110,
  direction: [0, 1, 0],
  gravity: -4,
  colours: ['#e4d7be'],
  fade: 'shrink',
  lessMotion: 'none',
  material: 'dust',
}

export type Fragment = { centre: Vector3D; radius: number; draw(renderer: Renderer, pose: Pose, owner: number): void }
export function debris(start: number, position3D: Vector3D, file: Emitter = { ...dust, count: 1 }) {
  const particles = (now: number) => {
    const tick = ((now - start) * ticksPerSecond) / 1000
    return tick >= file.life * ticksPerSecond ? [] : particlesAt3D(file, { tick, startTick: 0, tickProgress: 0 })
  }
  return {
    particles,
    until: start + file.life * 1000,
    draw(renderer: Renderer) {
      const { drawBox } = rendererHost(renderer).parts.get(looseDrawing) as Drawing
      for (const { size, colour, position3D: offset } of particles(renderer.milliseconds)) {
        drawBox(renderer, {
          position3D: add3D(position3D, offset),
          scale3D: { x: size, y: size, z: size },
          color: colour,
          ...(file.material !== dust.material && { material: file.material }),
        })
      }
    },
  }
}

export function looseBody(chunk: Chunk, start: number, file: Emitter = dust) {
  const { figure, index, position3D, rotation3D, matrices } = chunk
  const regions = new Uint32Array(8)
  regions[index >>> 5] = 1 << (index & 31)
  const turn = { ...rotation3D, w: -rotation3D.w }
  const inverse = multiply(
    compose({ x: 0, y: 0, z: 0 }, turn),
    compose({ x: -position3D.x, y: -position3D.y, z: -position3D.z }),
  )
  const local: Matrix4[] = []
  for (let offset = 0; offset < matrices.length; offset += 16)
    local.push(multiply(inverse, new Float32Array(matrices.slice(offset, offset + 16))))
  const burst = debris(start, position3D, file)
  return {
    particles: burst.particles,
    draw(renderer: Renderer, pose: Pose, owner: number) {
      const { drawFigure } = rendererHost(renderer).parts.get(looseDrawing) as Drawing
      const root = compose(pose.position3D, pose.rotation3D)
      const moved = local.flatMap((matrix) => Array.from(multiply(root, matrix)))
      drawFigure(renderer, figure, { root: Array.from(root), matrices: moved }, { looseRegions: regions, owner })
      burst.draw(renderer)
    },
  }
}
