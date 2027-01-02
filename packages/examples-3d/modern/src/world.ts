import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as draw from '@automataframework/3d'
import * as physics from '@automataframework/physics'
import * as worlds from '@automataframework/worlds'
import { readAsset } from '@automataframework/shell'

const at = (x: number, y: number, z: number) => ({ x, y, z })
const still = at(0, 0, 0)
// The baked watchman uses region 8 for the eyes and garment layer 5 (region 21) for the strap.
const eyes = new Uint32Array(8)
eyes[0] = 1 << 8
const skin = new Uint32Array(8)
for (const region of [0, 1, 2, 3, 4, 9, 10]) skin[0] = skin[0]! | (1 << region)
const dressed = eyes.map((bits, index) => ~(bits | skin[index]!))
const detached = dressed.slice()
detached[0] = dressed[0]! & ~(1 << 21)
const gate = at(4.5, 1.4, 0)
const origin = at(4.5, 0, 1.25)

function initial() {
  return { broken: false, position3D: { ...origin }, facing3D: at(0, 0, 1), velocity: still, east: true }
}
type State = ReturnType<typeof initial>

export async function worldStation(hall: unknown) {
  const world = worlds.readBuiltWorld(hall, await (await readAsset('built/hall/colliders.json')).json())
  const tile = { vertices: [2, 0, 0, 2, 0, 3, 7, 0, 3, 7, 0, 0], polys: [{ vertices: [0, 1, 2, 3] }] }
  const route = worlds.readNavigation({ format: 1, mesh: { tiles: { hall: tile } } }, [])
  const modules: core.Module[] = [
    physics.physicsModule3D(await physics.loadPhysics3D()),
    core.createFeel({
      format: 1,
      kind: 'feel',
      id: 'feel',
      entries: [{ id: 'burst', event: 'hit', particles: 'spark' }],
    }),
    {
      name: 'world station',
      build(engine) {
        worlds.detachPart3D(engine)
        worlds.breakPiece3D(engine)
        engine.systems({
          onPrepare: [world.prepareOcclusion(() => ({ closed: { gate: true }, broken: [] }), undefined, engine)],
        })
      },
    },
  ]
  function tick(simulation: core.Simulation, state: State) {
    const actor = simulation.entities.queryFirst(scene.pose)!
    const { position3D } = state
    if (!state.broken && core.wasPressed(simulation, 'walk')) {
      worlds.breakPiece3D(simulation, 'gate')
      worlds.detachPart3D(simulation, 'sentinel', 'strap')
      const legs = { shape: 'capsule' as const, radius: 0.19, height: 1.18, position3D: at(0, -0.32, 0) }
      const chest = { shape: 'capsule' as const, radius: 0.21, height: 0.7, position3D: at(0, 0.05, 0) }
      const rotation = { ...still, w: 1 }
      physics.startRagdoll3D(
        simulation,
        'sentinel',
        [
          { bone: 'hips', shape: legs, mass: 2 },
          { bone: 'spineUpper', parent: 'hips', shape: chest, mass: 1 },
        ],
        ['hips', 'spineUpper'].map((bone, index) => ({
          bone,
          position3D: core.add3D(position3D, at(0, 0.91 + index * 0.48, 0)),
          rotation,
        })),
        at(3, 1, 0.6),
      )
      state.broken = true
    }
    if (simulation.state.tick % 90 === 1 || core.wasPressed(simulation, 'walk')) {
      core.playSound(simulation, 'impact', { position3D: at(4.5, 0.95, -0.22) })
      simulation.trigger(core.Events.hit, { position3D: at(3.79, 0.7, 0.18) })
    }
    if (state.broken) {
      const hips = physics.readRagdoll3D(simulation, 'sentinel')[0]!
      const root = scene.transform(scene.compose(hips.position3D, hips.rotation), at(0, -0.91, 0))
      scene.placeFigure(actor, { position3D: at(root.x, root.y, root.z), rotation3D: hips.rotation })
    } else {
      const walker = worlds.walkerFor(state, route, world.blockers, 0.68)
      walker.moveTo(at(state.east ? 5.24 : 3.76, 0, 1.25))
      const wish = walker.wish('sentinel', 0.18, state.velocity)
      state.velocity = worlds.steer(
        [wish],
        [{ position3D: at(4.82, 0, 1.53), radius: 0.15 }],
        core.secondsFromTicks(1),
      )[0]!
      if (!walker.tick(() => {}, state.velocity)) state.east = !state.east
      scene.placeFigure(actor, { position3D: state.position3D })
    }
    scene.stepFigures(simulation.entities, () => (state.broken ? [] : [scene.strideLayer(simulation.state.tick / 90)]))
  }
  return { modules, start, tick, drawStation, initial }
}

function start(simulation: core.Simulation) {
  for (const id of ['shaft', 'beacon']) draw.changeObject3D(simulation, id, { visible: true })
  physics.addBody3D(
    simulation,
    'floor',
    { type: 'static', shapes: [{ shape: 'box', size3D: at(9, 0.2, 8) }] },
    at(4.5, -0.1, 1),
  )
  scene.spawnFigure(simulation.entities, 'sentinel', { position3D: origin })
}

function drawStation(renderer: core.Renderer, actor: core.Entity, state: State, splat: boolean, aspect: number) {
  const id = splat ? 'watchman-figure-splat' : 'sentinel'
  const distance = Math.max(3.6, 3.6 / aspect)
  draw.camera(renderer, {
    position3D: at(4.5, 1.32, 1.25 + distance),
    target3D: at(4.5, 0.98, 1.25),
    fieldOfView: 36,
  })
  if (!state.broken)
    draw.drawBox(renderer, { position3D: gate, scale3D: at(1.8, 2.8, 0.1), color: '#395b68', owner: 60003 })
  draw.drawFigure(renderer, id, actor, {
    owner: 60001,
    material: 'skin',
    looseRegions: skin,
  })
  draw.drawFigure(renderer, id, actor, { owner: 60004, looseRegions: state.broken ? detached : dressed })
  draw.drawFigure(renderer, id, actor, { owner: 60002, material: 'eyes', looseRegions: eyes })
}
