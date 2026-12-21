import { modernLook3D } from '@automataframework/modern-3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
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
const joints = ['left', 'right', 'body'].map((name) => Object.assign({ name }, rest))
function butterfly(moon: boolean, layer = 0): studio.FigureMesh3D {
  const [positions, colors, bones]: [number[], number[], number[]] = [[], [], []]
  const [light, mid, dark]: [number, number, number] = moon
    ? [0x97ffdb, 0x29bde2, 0x6764df]
    : [0xffdf77, 0xff9345, 0xe94b63]
  for (const side of [-1, 1]) {
    let joint = side === 1 ? 1 : 0
    let depth = layer ? 0.015 : 0
    function triangle(color: number, ...points: number[]) {
      for (let i = 0; i < 6; i += 2) {
        positions.push(side * points[i]!, points[i + 1]!, depth)
        colors.push(color >> 16, (color >> 8) & 255, color & 255, 255)
        bones.push(joint, 0, 0, 0)
      }
    }
    if (layer === 1) {
      triangle(0x382755, 0.49, 0.4, 0.68, 0.56, 0.87, 0.4)
      triangle(0x382755, 0.49, 0.4, 0.68, 0.24, 0.87, 0.4)
      depth = 0.03
      triangle(0xffedbc, 0.61, 0.42, 0.72, 0.48, 0.69, 0.32)
      continue
    }
    if (layer === 2) {
      triangle(0x382755, 0.19, -0.16, 0.7, -0.34, 0.56, -0.46)
      triangle(0xffedbc, 0.2, -0.24, 0.56, -0.48, 0.47, -0.57)
      continue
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
    joint = 2
    depth = 0.05
    triangle(0xfff7cf, 0, 0.32, 0.065, 0.02, 0, -0.52)
    triangle(0xfff7cf, 0, 0.22, 0.03, 0.22, 0.22, 0.52)
  }
  return {
    kind: 'mesh',
    layer,
    positions: new Float32Array(positions),
    colors: new Uint8Array(colors),
    joints: new Uint16Array(bones),
    weights: Float32Array.from(bones, (_, i) => Number(i % 4 === 0)),
    normals: Float32Array.from(positions, (_, i) => Number(i % 3 === 2)),
  }
}
const key = Symbol()
const masks = { both: 7, plain: 1, spots: 3, bands: 5 }
const tag = { mask: 0 }
const vintage = vintageLook3D({ bloom: false })
function trackLayers(look: studio.FramePipeline3D): studio.FramePipeline3D {
  return {
    ...look,
    draw(frame, shot, hooks) {
      for (const batch of frame.solid.draws)
        if (studio.isFigureBatch3D(batch) && batch.tag === tag) tag.mask = batch.layerMask
      look.draw(frame, shot, hooks)
    },
  }
}
const paperWings: Game<{ wings: string; marks: keyof typeof masks }> = {
  init: () => ({ wings: 'sun', marks: 'both' }),
  update(state) {
    if (wasPressed('morph')) state.game.wings = state.game.wings === 'sun' ? 'moon' : 'sun'
    const { marks } = state.game
    if (wasPressed('marks')) state.game.marks = marks === 'plain' ? 'both' : 'plain'
    if (wasPressed('swap')) state.game.marks = marks === 'spots' ? 'bands' : 'spots'
    return state
  },
  draw({ game, tick }) {
    const current = partOf(key, () => ({ wings: '' }))
    if (current.wings !== game.wings) {
      const part = butterfly(game.wings === 'moon')
      if (!current.wings) studio.registerFigure3D('wings', [part, butterfly(false, 1), butterfly(false, 2)], { joints })
      else studio.updateFigure3D('wings', { positions: part.positions, colors: part.colors! })
      current.wings = game.wings
    }
    const phone = innerHeight > innerWidth && innerWidth <= 480
    const target3D = { ...origin, y: phone ? -0.4 : 0 }
    studio.camera3D({ position3D: { ...target3D, z: phone ? 4.5 : 3.55 }, target3D })
    const angle = motionLevel() ? 0 : 0.16 + 0.14 * Math.sin(tick / 12)
    const wing = (side: number) => compose3D(origin, { x: 0, z: 0, y: -side * Math.sin(angle), w: Math.cos(angle) })
    const matrices = [...wing(-1), ...wing(1), ...bind]
    studio.drawFigure3D('wings', { matrices }, { owner: 7, layerMask: masks[game.marks], tag })
  },
}
startGame(
  paperWings,
  studioShell(studio.openStage3D({ looks: [trackLayers(vintage), trackLayers(modernLook3D())] }), { tag }),
)
