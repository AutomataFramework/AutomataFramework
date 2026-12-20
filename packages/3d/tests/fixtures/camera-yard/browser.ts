import { context, type Context, listenFrom3D, add3D } from '@automataframework/core'
import { camera3D, run3D } from '../../../src/index.ts'
import { forward3D } from '../../../src/features/camera-angles/angles.ts'
import { makeHost } from '../../../../shell/src/features/make-host/make-host.ts'
import { manifest } from '../blockout/game.ts'

function yardHost(own: Context) {
  const parts = {
    actions: [],
    layouts: [],
    hints: { own },
    settings: {},
    keeper: {},
    capture: {},
    session: {},
    navigator: {},
    touch: {},
    film: () => ({}),
  }
  return makeHost(parts as unknown as Parameters<typeof makeHost>[0])
}

let yaw = 0
let host: ReturnType<typeof yardHost>
const position3D = { x: 3, y: 4, z: -7 }
const stage = await run3D(
  {
    init: () => 0,
    update: (state) => state,
    draw() {
      host ??= yardHost(context())
      camera3D({ position3D, target3D: { x: 0, y: 0, z: 0 } })
      camera3D({ position3D, target3D: add3D(position3D, forward3D(yaw, -15)) })
      listenFrom3D(position3D, forward3D(0), { x: 0, y: 1, z: 0 })
    },
  },
  { manifest },
)
stage.pause()
export function turn(degrees: number) {
  yaw = degrees
  stage.drawNow()
  return { yaw, facing: host.facing() }
}
Object.assign(stage, { turn })
