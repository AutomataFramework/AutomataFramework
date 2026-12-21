import { startGame } from '@automataframework/shell'
import { motionLevel, partOf, wasPressed, type Game } from '@automataframework/core'
import { compose3D } from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { studioShell } from '../../camera/src/stage.ts'

const origin = { x: 0, y: 0, z: 0 }
const bind = compose3D(origin)
const rotation3D = { ...origin, w: 1 }
const scale3D = { x: 1, y: 1, z: 1 }
const rest = { parent: -1, bind, inverseBind: bind, position3D: origin, rotation3D, scale3D }
const joints = ['left', 'right'].map((name) => Object.assign({ name }, rest))
function butterfly(moon: boolean): studio.FigureMesh3D {
  const [positions, colors, bones]: [number[], number[], number[]] = [[], [], []]
  const [light, mid, dark]: [number, number, number] = moon
    ? [0x97ffdb, 0x29bde2, 0x6764df]
    : [0xffdf77, 0xff9345, 0xe94b63]
  for (const side of [-1, 1]) {
    function triangle(color: number, ...points: number[]) {
      for (let i = 0; i < 6; i += 2) {
        positions.push(side * points[i]!, points[i + 1]!, color === 0xfff7cf ? 0.025 : 0)
        colors.push(color >> 16, (color >> 8) & 255, color & 255, 255)
        bones.push(side === 1 ? 1 : 0, 0, 0, 0)
      }
    }
    const tip = moon ? [0.85, 1.06] : [1.28, 0.73]
    const tail = moon ? [0.68, -1.04] : [0.39, -0.73]
    triangle(mid, 0, 0.16, 0.49, moon ? 0.78 : 0.62, ...tip)
    triangle(light, 0, 0.16, ...tip, 0.86, 0.23)
    triangle(mid, ...tip, 1.06, 0.08, 0.86, 0.23)
    triangle(dark, 0, 0.16, 0.86, 0.23, 0.67, -0.06)
    triangle(mid, 0.86, 0.23, 1.06, 0.08, 0.67, -0.06)
    triangle(light, 0, 0.16, 0.67, -0.06, 0, -0.1)
    triangle(mid, 0, -0.1, 0.67, -0.06, 0.86, -0.4)
    triangle(dark, 0, -0.1, 0.86, -0.4, ...tail)
    triangle(light, 0, -0.1, ...tail, 0, -0.37)
    triangle(0xfff7cf, 0, 0.32, 0.065, 0.02, 0, -0.52)
    triangle(0xfff7cf, 0, 0.22, 0.03, 0.22, 0.22, 0.52)
  }
  const normals = Float32Array.from(positions, (_, i) => Number(i % 3 === 2))
  const weights = Float32Array.from(bones, (_, i) => Number(i % 4 === 0))
  return {
    kind: 'mesh',
    positions: new Float32Array(positions),
    colors: new Uint8Array(colors),
    joints: new Uint16Array(bones),
    weights,
    normals,
  }
}
const key = Symbol()
const paperWings: Game<{ wings: string }> = {
  init: () => ({ wings: 'sun' }),
  update(state) {
    if (wasPressed('morph')) state.game.wings = state.game.wings === 'sun' ? 'moon' : 'sun'
    return state
  },
  draw({ game, tick }) {
    const current = partOf(key, () => ({ wings: '' }))
    if (current.wings !== game.wings) {
      const part = butterfly(game.wings === 'moon')
      if (!current.wings) studio.registerFigure3D('wings', part, { joints })
      else studio.updateFigure3D('wings', { positions: part.positions, colors: part.colors! })
      current.wings = game.wings
    }
    studio.clear3D('#11233d')
    const target3D = { ...origin, y: innerHeight > innerWidth ? 0.18 : 0 }
    studio.camera3D({ position3D: { ...target3D, z: 3.45 }, target3D })
    studio.light3D({ ambient: 0.85, sunDirection3D: { ...origin, z: 1 } })
    const angle = motionLevel() ? 0 : 0.16 + 0.14 * Math.sin(tick / 12)
    const wing = (side: number) => compose3D(origin, { x: 0, z: 0, y: -side * Math.sin(angle), w: Math.cos(angle) })
    const matrices = [...wing(-1), ...wing(1)]
    studio.drawFigure3D('wings', { matrices }, { owner: 7 })
  },
}
startGame(paperWings, studioShell(studio.openStage3D(), {}))
