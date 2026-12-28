import { vintageBox } from '../../shared/src/room.ts'
import { readAsset } from '@automataframework/shell'
import { contactPool, modernLook } from '@automataframework/3d/modern'
import { lookControls } from '../../pose/src/looks.ts'
import { azimuth, elevation } from './orbit.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'
import { extraAssets, stagePlace3D, galleryTools, shortLandscape } from '../../camera/src/stage.ts'

const read = async (path: string) => (await readAsset(path)).blob()

const at = (x: number, y: number, z: number) => ({ x, y, z })

const built = async (name: string) => new Uint8Array(await (await read('built/courtyard/' + name)).arrayBuffer())

async function start() {
  const [placed] = await (await readAsset('built/courtyard/assets.json')).json()
  const feet = [at(3, 0, 3.58), at(placed.position3D[0], placed.position3D[1], placed.position3D[2])]
  const root = 'built/public/models/quay/'
  const crate = await (await readAsset(root + 'manifest.json')).json()
  const budget = crate.budget
  const edges = studio.boxEdges(crate.collision.size, feet[1]!)
  let visible = false,
    level = 0

  const lightField = studio.readLightField(await built('light.bin'))
  const shell = studio.readBuiltScene(await built('shell.glb'), { light: lightField })
  type Fixture = [Parameters<typeof vintageBox>[0], number, number, number, number, number, number]
  const boxes: Fixture[] = await (await readAsset('content/fixtures.json')).json()
  const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox(m, at(x, y, z), at(w, h, d), 1000 + i))
  let tick = 0
  const contactPools = [contactPool(feet[0]!), contactPool(feet[1]!, 1.34, 0.86, 1)]
  for (const [material, x, , z] of boxes)
    if (material === 'glow' && z > 4) contactPools.push(contactPool(at(x, 0, z), 0.48))
  const pictures = await studio.loadStockTextures(
    (path) => read(new URL(`../../../3d/presets/textures/${path}`, import.meta.url).href),
    ['wood-colour'],
  )
  const modelTextures = { 60002: pictures['wood-colour']! }
  const look = vintageLook({
    modelTextures,
    lightField,
    time: () => core.secondsFromTicks(tick),
    contactPools,
  })
  const controls = lookControls()
  const settings = scene.cameras3D().look
  const speed = { x: 0, y: 0 }
  let yaw = 0,
    pitch = 0
  function select(index: number) {
    if (index === 1) level = (level + 1) % 3
    else if (index === 2) yaw = pitch = speed.x = speed.y = 0
    else visible = !visible
  }

  const game = core.defineGame<[], { status: string; used: number; limit: number; collision: string }>({
    traits: [],
    kinds: [],
    versions: [],
    start(_, simulation) {
      Object.assign(feet[0]!, stagePlace3D(simulation, 'watchman'))
      const world = simulation.entities
      scene.spawnFigure(world, 'watchman-figure', { position3D: feet[0]! })
      scene.stepFigures(world)
      return { ...describe(), collision: 'collisionOff' }
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          controls.toggle(simulation)
          if (core.wasPressed(simulation, 'collision')) select(0)
          const turns = scene.lookTurns(speed, scene.readLook(simulation), settings, core.secondsFromTicks(1))
          for (const turn of Object.values(turns)) {
            yaw += (turn.x * Math.PI) / 180
            pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
          }
          if (core.wasPressed(simulation, 'detail')) select(1)
          if (core.wasPressed(simulation, 'recenter')) select(2)
          tick = core.gameTick(state)
          Object.assign(state.game, describe())
          state.game.collision = visible ? 'collisionOn' : 'collisionOff'
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const position3D = eye()
          const portrait = innerHeight > innerWidth
          const targetHeight = portrait ? 1.17 : shortLandscape() ? 1.01 : 0.9
          const fieldOfView = portrait && level === 2 ? 42 : 50
          studio.camera(renderer, { position3D, target3D: at(4, targetHeight, 3.7), fieldOfView, near: 0.1, far: 35 })
          studio.drawFigure(renderer, 'watchman-figure', [...simulation.query(scene.pose)][0]!.get(scene.pose)!, {
            owner: 60001,
          })
          const detail = studio.selectDetail(crate, position3D, feet[1]!)
          studio.drawModel(renderer, detail.asset, { ...detail, owner: 60002 })
          if (visible) for (const edge of edges) studio.drawBox(renderer, { ...edge, color: '#48ffdc', owner: 60003 })
        },
      ],
    },
  })

  function eye() {
    const angle = azimuth - yaw
    const radius = [3.45, 8.5, 15][level]!
    // Lift over the lamps, figure and shop roof when circling behind the crate.
    const clearance = 1 - Math.cos(yaw)
    const rise = core.clamp(3.8 * clearance, elevation - pitch, 0.95)
    const orbit = radius * Math.cos(rise)
    const position3D = at(4.45 + Math.sin(angle) * orbit, 0.5 + radius * Math.sin(rise), 3.82 + Math.cos(angle) * orbit)
    return position3D
  }
  function describe() {
    const position3D = eye()
    const detail = studio.selectDetail(crate, position3D, feet[1]!)
    const { level: mesh } = detail
    return { status: level === 2 ? 'far' : mesh, used: budget[mesh], limit: budget.limits[mesh] }
  }
  startGame({
    ...game,
    modules: [
      ...(game.modules ?? []),
      extraAssets(studio.detailAssets(crate, root)),
      studio.module3D({
        scene: 'stage',
        looks: [
          look,
          modernLook({
            scene: { meshes: [...shell.meshes, ...fixtures] },
            lightField,
            contactPools,
            modelTextures,
          }),
          studio.plainLook(),
        ],
      }),
      galleryTools({ yaw: () => yaw, contactPools }, (view) => {
        controls.connect(view)
      }),
    ],
  })
}

await start()
