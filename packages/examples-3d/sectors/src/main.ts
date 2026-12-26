import { readAsset } from '@automataframework/shell'
import { modernLook3D } from '@automataframework/3d/modern'
import { lantern3D, contactPool3D } from '@automataframework/3d/modern'
import { lookControls } from '../../pose/src/looks.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { vintageBox3D, vintageLook3D, vintageInspection3D, type VintageSettings3D } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'
import { shortLandscape, stagePlace3D, galleryTools } from '../../camera/src/stage.ts'

const built = async (name: string) => new Uint8Array(await (await readAsset('built/hall/' + name)).arrayBuffer())

const at = (x: number, y: number, z: number) => ({ x, y, z })

async function start() {
  const query = new URLSearchParams(location.search)
  const skies = ['day', 'dusk', 'night', 'rain', 'fog'] as const
  let sky = Math.max(0, skies.indexOf(query.get('atmosphere') as (typeof skies)[number]))
  type Point = [number, number, number]
  type Station = { id: string; position3D: Point; lookAt3D: Point }
  type Plan = Pick<VintageSettings3D, 'sectors'> & { stations: Station[]; owners: Record<string, number> }
  const { stations, owners, sectors = [] }: Plan = await (await readAsset('built/hall/world.json')).json()
  let stage: studio.Stage3D
  let across = 0,
    forward = 0,
    view = 0
  const figures = ['watchman-figure', 'keeper-figure']
  const feet = [at(4.05, 0, 2.25), at(5.07, 0, 2.1)]
  const contactPools = [...feet.map((point) => contactPool3D(point)), contactPool3D(at(3.07, 0, 0.46), 1.04, 0.7, 1)]

  const lightField = studio.readLightField3D(await built('light.bin'))
  const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
  type Fixture = [Parameters<typeof vintageBox3D>[0], ...Point, ...Point]
  const boxes: Fixture[] = await (await readAsset('content/fixtures.json')).json()
  const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox3D(m, at(x, y, z), at(w, h, d), 1000 + i))
  // The back wall and ceiling limit sky visibility for the crate and its trim.
  for (const piece of fixtures.slice(0, 5)) piece.sky.fill(108)
  const lamps = boxes.filter(([m]) => m === 'glow').map(([, x, y, z]) => at(x, y, z))
  let tick = 0
  const look = vintageLook3D({
    ready: (value) => (controls.vintage = value),
    sectors,
    time: () => core.secondsFromTicks(tick),
  })
  const shaft = new Set([4, 5, 6, 7].map((i) => owners['terrace-' + i]))
  const builtScene = { meshes: [...shell.meshes.filter((mesh) => !shaft.has(mesh.owner)), ...fixtures] }
  const speed = { x: 0, y: 0 }
  let [yaw, pitch] = [0, 0]
  function select(index: number) {
    if (index === 0) sky = (sky + 1) % skies.length
    if (index === 1) view = (view + 1) % stations.length
    if (index === 1 || index === 3) across = forward = yaw = pitch = speed.x = speed.y = 0
    if (controls.active() !== 'plain')
      stage.setLook3D({ atmosphere: controls.active() === 'vintage' ? 'vintage-' + skies[sky] : skies[sky]! })
    controls.vintage!.update(lighting(sky))
  }
  function lighting(index: number): Partial<VintageSettings3D> {
    const atmosphere = skies[index]!
    const strength = [1.05, 0.46, 0.08, 0.1, 0.2][index]!
    const lamp = studio.atmospherePresets3D[atmosphere]!.gains.interior
    return {
      lightField,
      sectors,
      contactPools,
      sun: { sunKey: atmosphere, direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength, shadowRadius: 7 },
      pointLights: lamps.map((position3D) => ({ position3D, strength: lamp, radius: 5, colour: [1, 0.61, 0.24] })),
    }
  }
  function status() {
    const style = controls.active() === 'modern' ? 'Modern' : controls.active() === 'plain' ? 'Plain' : 'Vintage'
    return [stations[view]!.id, skies[sky], style].join(' · ')
  }
  const hall = (background?: boolean, name?: string): core.GameDefinition<{}> =>
    core.defineGame<[], {}>({
      traits: [],
      kinds: [],
      versions: [],
      start(_, simulation) {
        if (background === undefined) Object.assign(feet[0]!, stagePlace3D(simulation, 'watchman'))
        const world = simulation.entities
        for (const [i, id] of figures.entries()) scene.spawnFigure3D(world, id, { position3D: feet[i]! })
        scene.stepFigures3D(world)
        return {}
      },
      systems: {
        onTick: [
          (simulation) => {
            const state = simulation.state
            if (controls.toggle(simulation)) select(-1)
            for (const [i, action] of ['atmosphere', 'view'].entries())
              if (core.wasPressed(simulation, action)) select(i)
            if (core.wasPressed(simulation, 'style')) stage.look(controls.active() === 'plain' ? 'vintage' : 'plain')
            const [right, ahead] = core.stick(simulation, 'move')
            across = core.clamp(across + right * 0.02, -0.6, 0.6)
            forward = core.clamp(forward + ahead * 0.02, -0.6, 0.6)
            const turns = scene.lookTurns3D(
              speed,
              scene.readLook3D(simulation),
              scene.cameras3D().look,
              core.secondsFromTicks(1),
            )
            for (const turn of Object.values(turns)) {
              yaw += (turn.x * Math.PI) / 180
              pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
            }
            if (core.wasPressed(simulation, 'recenter')) select(3)
            tick = core.gameTick(state)
          },
        ],
        onPrepare: [
          (simulation, renderer) => {
            const live = background === undefined
            const station = live ? stations[view]! : (stations.find((s) => s.id === name) ?? stations[0]!)
            const [originX, b, originZ] = station.position3D
            const [x, y, z] = station.lookAt3D
            const angle = Math.atan2(x - originX, originZ - z) + (live ? yaw + (shortLandscape() ? 0.14 : 0) : 0)
            const radius = core.length2D({ x: x - originX, y: z - originZ })
            const a = originX + (live ? across * Math.cos(angle) + forward * Math.sin(angle) : 0)
            const c = originZ + (live ? across * Math.sin(angle) - forward * Math.cos(angle) : 0)
            const target3D = at(
              a + radius * Math.sin(angle),
              live ? y + pitch * radius : y,
              c - radius * Math.cos(angle),
            )
            studio.camera3D(renderer, { position3D: at(a, b, c), target3D, near: 0.1, far: 35 })
            const poses = [...simulation.query(scene.pose3D)]
            for (const [i, id] of figures.entries())
              if (!background || i)
                studio.drawFigure3D(renderer, id, poses[i]!.get(scene.pose3D)!, { owner: 60001 + i })
          },
        ],
      },
    })
  const points = lamps.map((point) => lantern3D(point, 'interior', 11300, 4.6, [1, 0.52, 0.16]))
  const controls = lookControls()
  const night = core.contentValue(studio.atmosphere3D, await (await readAsset('content/vintage-night.json')).json())
  const views: { station: string; settings: Partial<VintageSettings3D> }[] = skies.map((station, i) => ({
    station,
    settings: {
      ...lighting(i),
      atmosphere: station === 'night' ? night : studio.atmospherePresets3D['vintage-' + station]!,
    },
  }))
  views.push({ station: 'terrace', settings: lighting(0) })
  const tools = { yaw: () => yaw }
  const source = hall()
  startGame({
    ...source,
    modules: [
      ...(source.modules ?? []),
      studio.module3D({
        scene: 'stage',
        looks: [look, modernLook3D({ scene: builtScene, lightField, points, contactPools }), studio.plainLook3D()],
      }),
      galleryTools(tools, async (surface, options) => {
        const canvas = document.createElement('canvas')
        const inspect = await vintageInspection3D({ ...options, canvas }, builtScene, views, hall, 60001)
        Object.assign(tools, { inspect })
        stage = surface
        controls.connect(stage)
        select(-1)
        stage.hudValues = () => ({ status: 'viewStatus', details: status() })
      }),
    ],
  })
}

await start()
