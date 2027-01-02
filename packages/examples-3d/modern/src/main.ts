import { lightingStation } from '../../shared/src/lighting-station.ts'
import { materialStation } from '../../shared/src/materials-station.ts'
import { weatherStation } from './weather.ts'
import { engineControls } from '../../shared/src/engine.ts'
import { pointLight } from '../../shared/src/room.ts'
import { bulb, block } from '../../shared/src/props.ts'
import { securityMonitor } from './monitor.ts'
import { basin } from './basin.ts'
import { readAsset, startGame } from '@automataframework/shell'
import { stagePlace3D, galleryTools } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import * as looks from '@automataframework/3d/look'

const built = async (name: string) => new Uint8Array(await (await readAsset('built/hall/' + name)).arrayBuffer())

const at = (x: number, y: number, z: number) => ({ x, y, z })

const hasRenderer = (surface: { rendererName3D(): string }) => surface.rendererName3D() !== 'none'

function solarDay(atmosphere: 'day' | 'sunmist') {
  const clock = { latitude: 42, day: 81, north: 0 }
  const noon = studio.atmospherePresets.day!
  const dusk = studio.atmospherePresets.dusk!
  const dawn = {
    ...noon,
    sun: { ...noon.sun!, colour: '#ffd4ab', kelvin: 4300, lux: 26000, ambient: 0.42 },
    gains: { ...noon.gains, bounce: 0.13 },
    grade: { exposure: -0.6, temperature: -0.55, tint: -0.04, vibrance: 0.1, lift: 0 },
  }
  const goldenHour = {
    ...dusk,
    sun: { ...dusk.sun!, colour: '#ffa757', kelvin: 2700, lux: 60000, ambient: 0.4 },
    gains: { ...dusk.gains, bounce: 0.1 },
    grade: {
      exposure: -0.63,
      brilliance: 0.28,
      temperature: 0.42,
      tint: -0.22,
      vibrance: 0.12,
      saturation: 0.2,
      lift: 0.005,
    },
  }
  const sunset = {
    ...goldenHour,
    sun: { ...dusk.sun!, colour: '#ffe2ca', kelvin: 4900, lux: 140000, ambient: 0.34 },
    grade: {
      exposure: -0.23,
      brilliance: 0.28,
      temperature: 0.26,
      tint: -0.46,
      vibrance: 0.05,
      saturation: 0.08,
      lift: 0.004,
    },
  }
  const sun = { ...dawn.sun, direction3D: studio.sunDirection(6, clock) }
  let previousHour = -1
  function update(stage: studio.Stage3D, film: looks.Film) {
    const hour = 6 + core.clamp((film.time ?? 0) / 5, 0, 12)
    if (hour === previousHour) return
    previousHour = hour
    const morning = hour <= 12
    const share = (hour - (morning ? 6 : 12)) / 6
    const direction = studio.sunDirection(hour, clock)
    // Let scattering supply the warmth as the sun drops through the last two degrees.
    const evening = studio.blendAtmosphere(goldenHour, sunset, (0.04 - direction.y) / 0.02)
    const air = morning ? studio.blendAtmosphere(dawn, noon, share) : studio.blendAtmosphere(noon, evening, share)
    Object.assign(sun, air.sun, { direction3D: direction })
    stage.setLook({ atmosphere, filters: [{ id: 'grade', name: 'grade', on: true, settings: air.grade }] })
    stage.setWeather(morning ? 'night' : 'dusk', morning ? (1 - share) * 0.42 : share)
    // Weather blends stock presets. Apply the custom bounce and meter from the solar keyframes.
    film.lighting = { ...air.gains, lux: air.meter }
  }
  function reset() {
    previousHour = -1
  }
  return {
    get sun() {
      const { direction3D, lux, kelvin, ambient } = sun
      return { direction3D, lux, kelvin, ambient, strength: lux / 100000, colour: [1, 1, 1] as const }
    },
    update,
    reset,
  }
}

async function start(preview: URLSearchParams) {
  const route = preview.get('station')
  const lighting = lightingStation(route, preview)
  const lightField = looks.windowedIrradiance(studio.readLightField(await built(lighting.field)))
  const shell = studio.readBuiltScene(await built('shell.glb'), { light: lightField })
  const materials: Record<string, Partial<looks.PhysicalMaterial>> = await (
    await readAsset('content/materials.json')
  ).json()
  const hall = await (await readAsset('built/hall/world.json')).json()
  const meshes = shell.meshes.filter((mesh) => mesh.owner !== hall.owners['terrace-2'])
  const station = route === 'world' ? await (await import('./world.ts')).worldStation(hall) : undefined
  const direct = route === 'one-engine'
  const engine = engineControls(preview)
  const weather = weatherStation(route === 'weather')
  let comparing = direct
  const previewFog = !direct && preview.get('fog') === 'froxel'
  const solar = preview.get('time') === 'day' ? solarDay(previewFog ? 'sunmist' : 'day') : undefined
  const clouds = preview.get('clouds')
  const previewClouds = !direct && (clouds === 'layer' || clouds === 'volume')
  const position = previewFog ? at(5.86, 1.86, 0.38) : at(7.76, 1.45, 3.45)
  const points = [{ ...pointLight(position, 'interior', 2300, 4.2, [1, 0.36, 0.09]), shadow: true }]
  const film: looks.Film = {}
  const contactPools = [looks.contactPool(at(4.5, 0, -0.62)), looks.contactPool(at(8.6, 0, -2.5), 1)]
  const water: looks.Water = { bounds: [1.15, -3.68, 3.32, -0.55], height: 0.2 }
  const lamp = { ...pointLight(position, 'none', 900, 4.2, [1, 0.5, 0.24]), shadow: true }
  const vintage = looks.createLook(looks.vintage, { lightField, lamps: [lamp], water, weatherLayers: weather.layers })
  materials.glow = { ...materials.glow, emissive: 1.35 }
  const controls = lookControls()
  meshes.push(block(at(8.6, 0.4, -2.5)), bulb(position), basin(water, 2001))
  if (lighting.water) meshes.push(basin(lighting.water, 2002))
  const exhibit = route === 'materials' ? await materialStation(meshes, preview.get('recipe')) : undefined
  const path = { phase: -1, ms: 0, quality: undefined as 1 | 2 | 3 | undefined }
  let stage: studio.Stage3D
  let monitor: Awaited<ReturnType<typeof securityMonitor>> | undefined
  const tier = () => lighting.tier(stage)
  const moods = ['day', 'dusk', 'night', 'rain', 'fog']
  const currentSky = () => {
    const sky = stage.look3D().atmosphere
    if (sky === 'snowfall' || sky === 'snowclear') return 'day'
    return sky === 'sunmist' ? 'fog' : sky.replace(/^vintage-/, '')
  }
  function atmosphere(mood: string) {
    if (controls.active() === 'vintage') return 'vintage-' + mood
    return previewFog && controls.active() === 'modern' && mood === 'fog' ? 'sunmist' : mood
  }
  function sizeLook() {
    if (!hasRenderer(stage)) return
    const limit = controls.active() !== 'plain' && stage.rendererName3D() === 'webgl2'
    const passes = structuredClone(stage.look().passes)
    for (const cell of Object.values(passes)) {
      if (limit) cell.pixelRatio = 1.5
      cell.views = 1
    }
    if (controls.active() === 'modern' && (solar || preview.get('sky') === 'scattering'))
      for (const level of ['medium', 'high', 'ultra'] as const) passes[level].sky = 'scattering'
    if (controls.active() !== 'plain') lighting.configure(passes)
    if (station) {
      for (const level of ['medium', 'high', 'ultra'] as const) passes[level].gpuParticles = 128
      passes.high.materialLobes = passes.ultra.materialLobes = true
    }
    const fog = controls.active() === 'modern' && previewFog
    if (fog)
      for (const level of ['medium', 'high', 'ultra'] as const) {
        passes[level].volumetricFog = 'froxel'
        if (preview.get('hdr') === 'false') passes[level].hdr = false
      }
    if (previewClouds) {
      passes.medium.clouds = 'layer'
      passes.high.clouds = passes.ultra.clouds = clouds
    }
    exhibit?.configure(passes)
    stage.setLook({ passes, ...(fog && { atmosphere: atmosphere('fog') }) })
  }
  const view = { yaw: 0, pitch: 0, progress: 0, x: 0, splat: false, sun: false, box: false }
  const { bay } = lighting
  const initial = () => ({
    ...view,
    ...(station && { world: station.initial() }),
    station: exhibit ? 'Materials' : station ? 'world' : weather.active ? 'weather' : direct ? 'oneEngine' : bay,
    walking: false,
    speed: { x: 0, y: 0 },
  })
  const game = core.defineGame<[], ReturnType<typeof initial>>({
    traits: [],
    kinds: [],
    versions: [],
    start(_, simulation) {
      const world = simulation.entities
      if (station) station.start(simulation)
      else scene.spawnFigure(world, 'watchman-figure', { position3D: stagePlace3D(simulation, 'watchman') })
      scene.stepFigures(world)
      exhibit?.reset()
      comparing = direct
      return initial()
    },
    systems: {
      onTick: [
        (simulation) => {
          const { game: player } = simulation.state
          const previous = currentSky()
          const switched = controls.toggle(simulation)
          if (switched) sizeLook()
          const leavingWeather = weather.active && core.wasPressed(simulation, 'walk')
          if (weather.active) {
            if (switched) weather.apply(stage)
            if (leavingWeather) {
              weather.leave()
              player.station = bay
              stage.setLook(controls.active())
              sizeLook()
            } else weather.tick(stage, simulation)
          } else if (!station && !exhibit && !comparing && previous === 'fog' && core.wasPressed(simulation, 'mood')) {
            weather.apply(stage)
            player.station = 'weather'
            player.walking = player.sun = player.box = false
            player.progress = 0
          }
          if (comparing) engine.tick(stage, simulation, 'mood', 'splat')
          const world = simulation.entities
          const mood =
            !comparing && !weather.active && core.wasPressed(simulation, 'mood')
              ? moods[(moods.indexOf(previous) + 1) % moods.length]!
              : previous
          const next = ([2, 3, 1] as const)[stage.quality3D() - 1]!
          if (core.wasPressed(simulation, 'tier')) stage.quality((path.quality = next))
          lamp.power = { ...lamp.power, retro: studio.atmospherePresets[mood]!.gains.interior }
          const outside = player.sun
          if (!station && !leavingWeather && !weather.active && core.wasPressed(simulation, 'walk')) {
            player.box = player.station === 'Pool'
            player.sun = player.progress === 1
            player.walking = !player.walking && player.station === bay
            if (player.station === 'Box') player.station = 'Monitor'
            else if (player.station === 'Monitor') {
              player.station = 'oneEngine'
              comparing = true
              engine.apply(stage)
            } else if (comparing) {
              player.station = bay
              comparing = false
              stage.setLook(controls.active())
              sizeLook()
            }
          }
          if (!weather.active && (switched || mood !== previous || (mood === 'night' && outside !== player.sun))) {
            if (controls.active() === 'modern') solar?.reset()
            const night = player.sun ? { exposure: -4.8, lift: 0.013 } : { exposure: -1, lift: 0.02 }
            const grade =
              controls.active() === 'vintage' || mood === 'day' ? { sharpness: 0 } : mood === 'night' ? night : {}
            stage.setLook({
              atmosphere: atmosphere(mood),
              filters: [{ id: 'grade', name: 'grade', on: true, settings: grade }],
            })
          }
          if (switched && comparing) engine.apply(stage)
          if (!comparing && !weather.active && core.wasPressed(simulation, 'splat')) player.splat = !player.splat
          if (station && player.world) return station.tick(simulation, player.world)
          if (core.wasPressed(simulation, 'recenter')) player.yaw = player.pitch = player.speed.x = player.speed.y = 0
          const turns = scene.lookTurns(
            player.speed,
            scene.readLook(simulation),
            scene.cameras3D().look,
            core.secondsFromTicks(1),
          )
          for (const turn of Object.values(turns)) {
            player.yaw += (turn.x * Math.PI) / 180
            player.pitch = core.clamp(player.pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
          }
          const [x, y] = core.stick(simulation, 'move')
          player.x = core.clamp(player.x + x * 0.035, -0.68, 0.68)
          if (y && !weather.active) player.walking = y > 0
          player.progress = core.clamp(player.progress + (player.walking ? 1 : -1) / 48)
          const { progress } = player
          const origin = stagePlace3D(simulation, 'watchman')
          const z = (player.sun ? -2.8 : origin.z) + progress * (player.sun ? 6.18 : 4)
          contactPools[0]!.position3D = at(origin.x + player.x + 2.5 * progress ** 2, origin.y, z)
          scene.placeFigure(world.queryFirst(scene.pose)!, { position3D: contactPools[0]!.position3D })
          scene.stepFigures(world, () => (progress > 0 && progress < 1 ? [scene.strideLayer(3 * progress)] : []))
          if (!exhibit && !weather.active && !comparing && player.station !== 'Monitor')
            player.station = player.box ? 'Box' : z < 0 ? (player.sun ? 'Pool' : bay) : 'Hall'
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const { world } = simulation.state.game
          if (station && world) {
            station.drawStation(
              renderer,
              simulation.query(scene.pose)[0]!,
              world,
              simulation.state.game.splat,
              stage.canvas.width / stage.canvas.height,
            )
            return
          }
          for (const pool of contactPools) studio.drawContactPool(renderer, pool)
          const {
            tick,
            game: { progress, x, yaw, pitch, splat, box, sun: outside },
          } = simulation.state
          film.time = core.secondsFromTicks(tick)
          const jitter = !weather.active && (outside || progress > 0 || currentSky() !== 'day')
          if (controls.active() === 'modern' && stage.look().jitter !== jitter) stage.setLook({ jitter })
          if (!weather.active && solar && controls.active() === 'modern') {
            solar.update(stage, film)
            void controls.modern?.update({ film, sun: solar.sun })
          }
          const aspect = stage.canvas.width / stage.canvas.height
          const z = outside ? -2.8 + progress * 6.18 : 0.15 + progress * 3.23,
            centre = 4.5 + x + progress * (aspect > 2.4 ? 1.76 : 1.04)
          const bayRadius = outside ? 2.72 : aspect > 2.4 ? 6.25 : core.clamp(4.5 / aspect, 4.78, 5.0)
          const radius = bayRadius + (4.15 - bayRadius) * progress
          const offset = path.phase < 0 ? 0 : 0.4 * Math.cos(2 * Math.PI * path.phase)
          const height = (outside ? 2.15 : lighting.height) - pitch * 3
          // Keep the box and the adjoining wall in view above the shaded floor joint.
          const lens = Math.min(42, (360 / Math.PI) * Math.atan(0.7 / aspect))
          studio.camera(
            renderer,
            exhibit
              ? exhibit.camera(x, aspect)
              : weather.active
                ? {
                    position3D: at(5.6 + x, 1.25, -0.28),
                    target3D: at(5.6 + x + 4 * Math.sin(yaw), 1.1 + pitch * 4, -0.28 - 4 * Math.cos(yaw)),
                    fieldOfView: 64,
                  }
                : box || path.phase >= 0
                  ? { position3D: at(5.4, 1, -2 + offset), target3D: at(8.6, 0.65, -2.65), fieldOfView: lens }
                  : previewClouds && !outside && progress === 0
                    ? {
                        position3D: at(centre + 1.75, 2.6, -0.25),
                        target3D: at(centre + 1.75 + 4 * Math.sin(yaw), 5.5 + pitch * 5, -0.25 - 4 * Math.cos(yaw)),
                        fieldOfView: 86,
                      }
                    : {
                        fieldOfView: outside ? 56 - 20 * progress : lighting.fieldOfView,
                        position3D: at(centre - radius * Math.sin(yaw), height, z + radius * Math.cos(yaw)),
                        target3D: at(
                          centre,
                          outside ? 1.12 : aspect > 2.4 ? 0.79 + progress * 0.29 : aspect < 1 ? 1.85 : 1.08,
                          z,
                        ),
                      },
          )
          monitor?.place(renderer, simulation.state.game.station === 'Monitor', film.time, aspect)
          const id = 'watchman-figure' + (splat ? '-splat' : '')
          studio.drawFigure(renderer, id, simulation.query(scene.pose)[0]!, {
            owner: 60001,
            ...(!splat && exhibit?.figure),
          })
        },
      ],
    },
  })
  const tools = {}
  const ready = (value: looks.LookControls) => (controls.modern = value)
  const gallery = looks.createLook(looks.modern, {
    scene: exhibit?.scene ?? { meshes, ...(station && { shards: station.shards }) },
    weatherLayers: weather.layers,
    ...lighting.look,
    ...(solar && { sun: solar.sun }),
    ready,
    lightField,
    materials,
    lamps: points,
    film,
    water,
    timing: (ms: number) => (path.ms = ms),
  })
  startGame({
    ...game,
    modules: [
      ...(game.modules ?? []),
      studio.module3D({
        scene: station ? 'world-station' : lighting.scene,
        looks: [vintage, gallery, studio.plainLook()],
        beforeDraw3D: () => {
          monitor?.draw()
          exhibit?.paint()
        },
      }),
      ...(station?.modules ?? []),
      galleryTools(tools, async (surface) => {
        if (hasRenderer(surface)) monitor = await securityMonitor(surface.canvas)
        if (exhibit && hasRenderer(surface)) await exhibit.connect(surface.canvas)
        stage = surface
        controls.connect(stage)
        sizeLook()
        if (direct) engine.apply(stage)
        if (weather.active) weather.apply(stage)
        if (controls.active() === 'modern') solar?.update(stage, film)
        const { quality, readTargets3D: read, rendererName3D: renderer } = stage
        if (lighting.active || (previewClouds && path.quality === undefined)) {
          // Restore the saved tier once per renderer. Later choices belong to the player.
          stage.quality = () => {
            stage.quality = quality
            quality((path.quality ??= lighting.active || clouds === 'volume' ? 3 : 2))
          }
        } else if (!previewClouds) {
          stage.quality = (level) =>
            quality(path.quality ?? (previewFog && controls.active() === 'modern' && level === 1 ? 2 : level))
          if (previewFog) stage.quality(stage.quality3D())
        }
        const style = () => (controls.active() === 'modern' ? { tier: tier() } : { look: controls.active() })
        stage.hudValues = () =>
          weather.active
            ? { ...weather.status(), ...style() }
            : comparing
              ? { ...engine.status(stage), look: controls.active() }
              : { mood: currentSky(), ...style() }
        Object.assign(tools, { look: controls.modern, points, read, renderer, film, path, stage, tier })
      }),
    ],
  })
}

const preview = new URLSearchParams(globalThis.location?.search)
if (preview.get('station') === 'geometry')
  await (await import('../../shared/src/geometry-station.ts')).geometryStation(preview)
else await start(preview)
