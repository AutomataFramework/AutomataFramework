import { readAsset } from '@automataframework/shell'
import { modernLook3D } from '@automataframework/3d/modern'
import { lookControls } from '../../pose/src/looks.ts'
import { waymark } from '../../orbit/src/room.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { vintageBox3D, vintageLook3D } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'
import { stagePlace3D, galleryTools } from '../../camera/src/stage.ts'
import { loadEnvironment3D, createWalker3D, walkerFor3D, settleWalker3D } from '@automataframework/worlds'
import { followRoute2D, requestRoute } from '@automataframework/extensions/paths'

const at = (x: number, y: number, z: number) => ({ x, y, z })

type Box = [Parameters<typeof vintageBox3D>[0], number, number, number, number, number, number]
type Backing = [kind: 'backing', x: number, y: number, z: number, width: number, height: number, facingZ: -1 | 1]

// The camera stays between the two walls. Face the backing outwards so only its shadow reaches the walkway.
function backing3D([, x, y, z, width, height, facing]: Backing, owner: number): scene.BuiltMesh3D {
  const positions = new Float32Array(18)
  const normals = new Float32Array(18)
  const tangents = new Float32Array(18)
  const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1])
  for (let i = 0; i < 6; i++) {
    positions.set([x + facing * (uv[2 * i]! - 0.5) * width, y + (uv[2 * i + 1]! - 0.5) * height, z], i * 3)
    normals[i * 3 + 2] = facing
    tangents[i * 3] = facing
  }
  return {
    owner,
    material: 'wood',
    positions,
    normals,
    tangents,
    uv,
    sky: new Uint8Array(6),
    bentNormals: new Int8Array(12),
    lightmapUV: new Float32Array(12),
  }
}

async function bootWorld() {
  const assets = core.createAssetServer({
    read: async (path) => new Uint8Array(await (await readAsset(path)).arrayBuffer()),
  })
  const { world: harbour, light: lightField, built: shell } = await loadEnvironment3D(assets, 'harbour')
  const { map, blockers, start, reach } = harbour
  assets.destroy()
  let actor = createWalker3D(map, start)
  let here = start
  let tick = 0
  function depart() {
    if (actor.walk.goal >= 0) return
    walkerFor3D(actor, map, blockers, 3)
    const goal = here === start ? reach[0]! : start
    if (!requestRoute(map, blockers, actor.walk, map.places.get(here)!, map.places.get(goal)!)) return
    here = goal
  }
  const stride: scene.PoseLayer3D = ({ rotations }, rig) => {
    if (actor.walk.goal < 0) return
    for (const [i, joint] of rig.joints.entries()) {
      if (!joint.name.startsWith('upperLeg')) continue
      const angle = Math.sin(actor.position3D.x * 4) * (joint.name.endsWith('Left') ? 0.24 : -0.24)
      const { x, y, z, w } = joint.rotation3D,
        c = Math.cos(angle),
        s = Math.sin(angle)
      rotations.splice(i * 4, 4, c * x + s * w, c * y - s * z, c * z + s * y, c * w - s * x)
    }
  }
  const firstFixture = 1000
  const fixtures: (Box | Backing)[] = await (await readAsset('content/fixtures.json')).json()
  const meshes = fixtures.map((fixture, index) => {
    const owner = firstFixture + index
    if (fixture[0] === 'backing') return backing3D(fixture, owner)
    const [material, x, y, z, width, height, depth] = fixture
    return vintageBox3D(material, at(x, y, z), at(width, height, depth), owner)
  })
  // Modern draws both sides of unbaked fixtures, so hide the panels in its colour and owner passes.
  const opacity = (owner: number) => (fixtures[owner - firstFixture]?.[0] === 'backing' ? 0 : 1)
  const { textures, materials } = await waymark(readAsset)
  const look = vintageLook3D({
    lightField,
    textures,
    time: () => core.secondsFromTicks(tick),

    sun: { sunKey: 'day', direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength: 1.05, shadowRadius: 14 },
  })
  const controls = lookControls()
  const lookSpeed = { x: 0, y: 0 }
  let yaw = 0,
    pitch = 0
  const id = 'watchman-figure'
  const game = core.defineGame<[], { status: string }>({
    traits: [],
    kinds: [],
    versions: [],
    start(_, simulation) {
      const world = simulation.entities
      actor = createWalker3D(map, start)
      here = start
      tick = yaw = pitch = lookSpeed.x = lookSpeed.y = 0
      scene.spawnFigure3D(world, id, { position3D: actor.position3D })
      scene.stepFigures3D(world)
      return { status: 'toPier' }
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          controls.toggle(simulation)
          tick++
          if (core.wasPressed(simulation, 'walk')) depart()
          if (actor.walk.goal >= 0) {
            const { walk, position2D, speed } = walkerFor3D(actor, map, blockers, 3)
            followRoute2D(map, blockers, walk, position2D, speed)
            settleWalker3D(actor, map)
          }
          const turns = scene.lookTurns3D(
            lookSpeed,
            scene.readLook3D(simulation),
            scene.cameras3D().look,
            core.secondsFromTicks(1),
          )
          for (const turn of Object.values(turns)) {
            yaw += (turn.x * Math.PI) / 180
            pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
          }
          if (core.wasPressed(simulation, 'recenter')) yaw = pitch = lookSpeed.x = lookSpeed.y = 0
          const entity = [...simulation.entities.query(scene.pose3D)][0]!
          const angle = Math.atan2(actor.facing3D.x, actor.facing3D.z) / 2
          scene.placeFigure3D(entity, {
            position3D: actor.position3D,
            rotation3D: { x: 0, y: Math.sin(angle), z: 0, w: Math.cos(angle) },
          })
          scene.stepFigures3D(simulation.entities, () => [stride])
          state.game.status =
            actor.walk.goal >= 0
              ? here === start
                ? 'walkingMarket'
                : 'walkingPier'
              : here === start
                ? 'toPier'
                : 'toMarket'
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const { x, y, z } = actor.position3D
          const rise = core.clamp((x - 11) / 3.5) * 1.2
          const position3D = at(x - Math.sin(yaw) * 3.6, y + 1.48 - pitch * 3 + rise, z + Math.cos(yaw) * 3.6)
          studio.camera3D(renderer, { position3D, target3D: at(x, y + 0.95, z), near: 0.1, far: 35 })
          studio.drawPlane3D(renderer, {
            position3D: stagePlace3D(simulation, 'water'),
            scale3D: at(7, 1, 8),
            color: '#285f76',
            owner: 2000,
          })
          const time = core.secondsFromTicks(tick)
          for (let i = 0; i < 12; i++) {
            const wave = Math.sin(i * 11 + time)
            studio.drawPlane3D(renderer, {
              position3D: at(11.6 + ((i * 2.73) % 5.8) + wave * 0.08, 0.29, -1.25 - i * 0.31),
              scale3D: at(0.6 + wave * 0.35, 1, 0.07),
              color: i % 3 ? '#427e96' : '#739dae',
              owner: 2000,
            })
          }
          studio.drawFigure3D(renderer, id, [...simulation.query(scene.pose3D)][0]!.get(scene.pose3D)!, {
            owner: 60001,
          })
        },
      ],
    },
  })
  startGame({
    ...game,
    modules: [
      ...(game.modules ?? []),
      studio.module3D({
        scene: 'stage',
        looks: [
          look,
          modernLook3D({ scene: { meshes: [...shell.meshes, ...meshes], opacity }, lightField, materials }),
          studio.plainLook3D(),
        ],
      }),
      galleryTools({ yaw: () => yaw, pitch: () => pitch, position: () => actor.position3D }, (view) => {
        controls.connect(view)
      }),
    ],
  })
}

await bootWorld()
