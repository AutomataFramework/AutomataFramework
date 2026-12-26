import { readAsset } from '@automataframework/shell'
import { modernLook3D } from '@automataframework/3d/modern'
import { lantern3D, contactPool3D } from '@automataframework/3d/modern'
import { lookControls } from '../../pose/src/looks.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { vintageBox3D, vintageLook3D, vintageInspection3D, type VintageSettings3D } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'
import { stagePlace3D, galleryTools, shortLandscape } from '../../camera/src/stage.ts'

const read = async (path: string) => (await readAsset(path)).blob()

const at = (x: number, y: number, z: number) => ({ x, y, z })

async function start() {
  const query = new URLSearchParams(location.search)
  const skies = ['day', 'dusk', 'night', 'rain', 'fog'] as const
  let sky = Math.max(0, skies.indexOf(query.get('atmosphere') as (typeof skies)[number]))
  const flags = ['', 'edges', 'crt', 'surface'].map((key, i) => query.get(key) === ['', '1', '1', 'splat'][i])
  const figures = ['watchman-figure', 'keeper-figure']
  const feet = [at(3.4, 0, 3.58), at(4.58, 0, 3.82)]

  const contactPools = feet.map((point) => contactPool3D(point))
  const built = async (name: string) => new Uint8Array(await (await read('built/courtyard/' + name)).arrayBuffer())
  const lightField = studio.readLightField3D(await built('light.bin'))
  const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
  type Fixture = [Parameters<typeof vintageBox3D>[0], number, number, number, number, number, number]
  const boxes: Fixture[] = await (await readAsset('content/fixtures.json')).json()
  const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox3D(m, at(x, y, z), at(w, h, d), 1000 + i))
  const lamps = boxes
    .filter(([m]) => m === 'glow')
    .toSorted((a, b) => b[3] - a[3])
    .map(([, x, y, z]) => ({ position3D: at(x, y, z), radius: z > 4 ? 3.5 : 3.3, colour: [1, 0.61, 0.24] as const }))
  for (const { position3D: p } of lamps) if (p.z > 4) contactPools.push(contactPool3D(at(p.x, 0, p.z), 0.48))
  let tick = 0
  const palette = await studio.loadMaterialPictures3D(read, 'built/courtyard')
  const look = vintageLook3D({
    ready: (value) => (controls.vintage = value),
    time: () => core.secondsFromTicks(tick),
    palette,
  })
  const builtScene = { meshes: [...shell.meshes, ...fixtures] }
  const settings = scene.cameras3D().look
  const speed = { x: 0, y: 0 }
  let [yaw, pitch] = [0, 0]
  function select(index: number) {
    if (index === 0) sky = (sky + 1) % skies.length
    if (index === 4) yaw = pitch = speed.x = speed.y = 0
    if (index > 0 && index < 4) flags[index] = !flags[index]
    if (index <= 0 && controls.active() !== 'plain')
      stage.setLook3D({
        atmosphere:
          controls.active() === 'vintage'
            ? 'vintage-' + skies[sky]
            : skies[sky] === 'day'
              ? 'day-outdoors'
              : skies[sky]!,
      })
    controls.vintage!.update(lighting(sky))
    if (controls.active() === 'vintage') stage.setLook3D({ edges: !!flags[1], hybridScreen: !!flags[2] })
  }
  function lighting(index: number): Partial<VintageSettings3D> {
    const atmosphere = skies[index]!
    const lamp = studio.atmospherePresets3D[atmosphere]!.gains.exterior
    const strength = [1.05, 0.46, 0.08, 0.1, 0.2][index]!
    return {
      lightField,
      contactPools,
      sun: { sunKey: atmosphere, direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength, shadowRadius: 7 },
      pointLights: lamps.map((light) => Object.assign({ strength: lamp }, light)),
    }
  }
  function status() {
    const effects = !shortLandscape() && controls.active() === 'vintage' ? flags.slice(1, 3) : []
    const surface = flags[3] ? 'splat' : 'mesh'
    const suffix = ['Edges', 'Crt'].filter((_, i) => effects[i]).join('')
    const { textures } = stage.look3D()
    return { textures, look: controls.active(), sky: skies[sky]!, surface: surface + suffix }
  }
  const courtyard = (background?: boolean): core.GameDefinition<{}> =>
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
            if (controls.active() !== 'plain' && core.wasPressed(simulation, 'textures'))
              stage.setLook3D({ textures: stage.look3D().textures === 'source' ? 'palette' : 'source' })
            for (const [i, action] of ['atmosphere', 'edges', 'crt', 'surface'].entries())
              if (core.wasPressed(simulation, action)) select(i)
            const turns = scene.lookTurns3D(speed, scene.readLook3D(simulation), settings, core.secondsFromTicks(1))
            for (const turn of Object.values(turns)) {
              yaw += (turn.x * Math.PI) / 180
              pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
            }
            if (core.wasPressed(simulation, 'recenter')) select(4)
            tick = core.gameTick(state)
          },
        ],
        onPrepare: [
          (simulation, renderer) => {
            const live = background === undefined
            const angle = (live ? -yaw : 0) - 0.035
            const position3D = at(
              4 + Math.sin(angle) * 3.43,
              1.36 - 3 * (live ? pitch : 0),
              3.7 + Math.cos(angle) * 3.43,
            )
            const shift = live && shortLandscape() ? 1.3 : live && innerWidth < 400 ? -0.44 : 0
            const height = live && innerWidth < 400 ? 1.58 : live && innerHeight > innerWidth ? 0.76 : 0.97
            const target3D = at(4 + shift * Math.cos(angle), height, 3.7 - shift * Math.sin(angle))
            studio.camera3D(renderer, { position3D, target3D, near: 0.1, far: 35 })
            const poses = [...simulation.query(scene.pose3D)]
            for (const [i, id] of figures.entries())
              if (!background || i)
                studio.drawFigure3D(renderer, id + (live && flags[3] ? '-splat' : ''), poses[i]!.get(scene.pose3D)!, {
                  owner: 60001 + i,
                })
          },
        ],
      },
    })
  const points = lamps.map(({ position3D }) =>
    lantern3D(position3D, 'exterior', position3D.z > 4 ? 4300 : 1300, 3.6, [1, 0.48, 0.16]),
  )
  const controls = lookControls()
  let stage: studio.Stage3D
  const skies3D = await Promise.all(
    skies.map(async (station) =>
      core.contentValue(studio.atmosphere3D, await (await readAsset('content/vintage-' + station + '.json')).json()),
    ),
  )
  const views = skies.map((station, i) => ({
    station,
    settings: { ...lighting(i), atmosphere: skies3D[i]! },
  }))
  const tools = {
    yaw: () => yaw,
    contactPools,
    points,
    step: core.step,
    hash: core.hashState,
    newState: core.newState,
    hostOf: core.hostOf,
  }
  const source = courtyard()
  startGame({
    ...source,
    modules: [
      ...(source.modules ?? []),
      studio.module3D({
        scene: 'stage',
        looks: [
          look,
          modernLook3D({ scene: builtScene, lightField, points, contactPools, palette }),
          studio.plainLook3D(),
        ],
      }),
      galleryTools(tools, async (view, options) => {
        const canvas = document.createElement('canvas')
        const inspect = await vintageInspection3D({ ...options, canvas }, builtScene, views, courtyard, 60001)
        Object.assign(tools, { inspect })
        stage = view
        controls.connect(stage)
        select(-1)
        if (query.get('textures') === 'palette') stage.setLook3D({ textures: 'palette' })
        stage.hudValues = status
      }),
    ],
  })
}

await start()
