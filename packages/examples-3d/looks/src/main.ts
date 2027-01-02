import { engineControls } from '../../shared/src/engine.ts'
import { paintCourtyard } from './paint.ts'
import { vintageInspection } from '../../shared/src/inspection.ts'
import { pointLight, vintageBox } from '../../shared/src/room.ts'
import { readAsset } from '@automataframework/shell'
import {
  contactPool,
  createLook,
  modern,
  vintageHighPixel,
  vintage as vintagePreset,
  vintageLowPixel,
  type LookOptions,
} from '@automataframework/3d/look'
import { lookControls } from '../../pose/src/looks.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'

import { startGame } from '@automataframework/shell'
import { stagePlace3D, galleryTools, shortLandscape } from '../../camera/src/stage.ts'

const read = async (path: string) => (await readAsset(path)).blob()

const at = (x: number, y: number, z: number) => ({ x, y, z })

async function start() {
  const query = new URLSearchParams(location.search)
  const cameraSky = query.get('cameraSky')
  const mode = query.get('depthOfField')
  const depthOfField = mode === 'photo' || mode === 'always' ? mode : undefined
  let previewFocus = !!depthOfField
  const focusDistance = core.clamp(Number(query.get('focusDistance')) || 3.45, 0.5, 50)
  const aperture = core.clamp(Number(query.get('aperture')) || 2.8, 0.5, 128)
  const focusStrength = core.clamp(Number(query.get('focusStrength') ?? 1))
  const motion = query.get('motionBlur')
  const motionBlur = motion === 'photo' || motion === 'always' ? motion : undefined
  const shutter = Number(query.get('shutter'))
  const manualShutter = shutter >= 1 / 32000 && shutter <= 60
  const physical = depthOfField
    ? { aperture, shutter: manualShutter ? shutter : aperture ** 2 / 40000, sensitivity: 100 }
    : manualShutter
      ? { aperture: 16, shutter, sensitivity: 100 }
      : query.get('exposure') === 'fixed'
        ? { aperture: 16, shutter: 1 / 250, sensitivity: 100 }
        : undefined
  const engine = engineControls(query)
  const reflections = query.get('reflections')
  const recipes = ['outline-hull', 'outline-through-wall', 'hit-flash', 'rim-highlight', 'x-ray']
  const requested = query.get('recipe') ?? ''
  const recipe =
    query.get('station') === 'material-recipes'
      ? (recipes.find((name) => name === requested) ?? 'outline-hull')
      : undefined
  const recipeStrength = query.get('strength') === '0' ? 0 : 1
  const lens = [studio.chromaticAberrationFilter(), studio.lensFlareFilter()].filter(({ name }) => query.has(name))
  const deband = query.get('deband')
  const comparing = query.get('station') === 'one-engine'
  const vertexLight = query.get('lighting') ?? query.get('vertexLight')
  const painted = vertexLight === 'painted' || vertexLight === 'both'
  const rectangles = query.get('areaLights')
  const masks = query.get('lightCookies')
  const spots = masks === 'on' || masks === 'off'
  const showcase = spots || painted || vertexLight === 'lamps' || vertexLight === 'off'
  const skies = ['day', 'dusk', 'night', 'rain', 'fog'] as const
  const initialSky = cameraSky ?? query.get('atmosphere') ?? (painted ? 'night' : 'day')
  let sky = core.clamp(skies.indexOf(initialSky as (typeof skies)[number]), 0, skies.length - 1)
  let edges = query.get('edges') === '1'
  let splat = query.get('surface') === 'splat'
  const figures = ['watchman-figure', 'keeper-figure']
  const feet = recipe ? [at(3.4, 0, 4.3), at(4.58, 0, 3.1)] : [at(3.4, 0, 3.58), at(4.58, 0, 3.82)]

  const contactPools = feet.map((point) => contactPool(point))
  const built = async (name: string) => new Uint8Array(await (await read('built/courtyard/' + name)).arrayBuffer())
  const probes = reflections === 'probes'
  const lightField = studio.readLightField(
    probes ? new Uint8Array(await (await read('probe-room/light.bin')).arrayBuffer()) : await built('light.bin'),
  )
  const shell = studio.readBuiltScene(await built('shell.glb'), { light: lightField })
  type Fixture = [Parameters<typeof vintageBox>[0], number, number, number, number, number, number]
  const boxes: Fixture[] = await (await readAsset('content/fixtures.json')).json()
  const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox(m, at(x, y, z), at(w, h, d), 1000 + i))
  const lamps = boxes
    .filter(([m]) => m === 'glow')
    .toSorted((a, b) => b[3] - a[3])
    .map(([, x, y, z]) => ({ position3D: at(x, y, z), floor: z > 4 }))
  for (const { position3D: p, floor } of lamps) if (floor) contactPools.push(contactPool(at(p.x, 0, p.z), 0.48))
  let tick = 0
  const palette = await studio.loadMaterialPictures(read, 'built/courtyard')
  const look = createLook(vintagePreset, {
    ready: (value) => (controls.vintage = value),
    time: () => core.secondsFromTicks(tick),
    palette,
  })
  const meshes = [...shell.meshes, ...fixtures]
  const builtScene: studio.BuiltScene = { meshes }
  const pavingMode = query.get('paving')
  if (pavingMode && ['parallax', 'detail', 'triplanar', 'broken', 'layers', 'weather', 'lobes'].includes(pavingMode)) {
    const preset = new URL('../../../3d/presets/materials/cobble.json', import.meta.url)
    const cobble = studio.material.schema.parse(await (await readAsset(preset.href)).json())
    const maps = {
      ...cobble.maps,
      ...(pavingMode === 'parallax' && { height: cobble.maps.colour }),
      ...(pavingMode === 'detail' && { detail: 'stone-colour' }),
    }
    const paving = studio.material.schema.parse({
      ...cobble,
      maps,
      ...(pavingMode === 'parallax' && { parallax: { scale: 0.08, steps: 16 } }),
      ...(pavingMode === 'detail' && { detailSize: 0.22 }),
      ...(pavingMode === 'triplanar' && { projection: pavingMode }),
      ...(pavingMode === 'broken' && { tiling: pavingMode }),
      ...(pavingMode === 'layers' && {
        layers: [{ id: 'lichen', material: 'lichen', mask: { map: cobble.maps.colour } }],
      }),
      ...(pavingMode === 'weather' && { weather: { wear: 0.35, dirt: 0.8, growth: 0.65 } }),
      ...(pavingMode === 'lobes' && { coat: 0.8, iridescence: 0.45, anisotropy: 0.7 }),
    })
    const pictures = await studio.loadStockTextures(
      (path) => read(new URL(`../../../3d/presets/textures/${path}`, import.meta.url).href),
      Object.values(paving.maps).filter((name) => name !== undefined),
    )
    const lichen = { ...cobble, id: 'lichen', linearColour: [0.12, 0.32, 0.06] as const, roughness: 0.94 }
    builtScene.surfaces = { materials: { cobble: paving, ...(pavingMode === 'layers' && { lichen }) }, pictures }
  }
  if (showcase)
    paintCourtyard(
      meshes,
      lamps.map((lamp) => lamp.position3D),
    )
  const settings = scene.cameras3D().look
  const speed = { x: 0, y: 0 }
  let [yaw, pitch] = [0, 0]
  function select(action = 'style') {
    if (action === 'atmosphere') sky = (sky + 1) % skies.length
    if (action === 'edges') edges = !edges
    if (action === 'surface') splat = !splat
    if (!cameraSky && (action === 'style' || action === 'atmosphere') && controls.active() !== 'plain')
      stage.setLook3D({
        atmosphere:
          controls.active() === 'vintage'
            ? 'vintage-' + skies[sky]
            : skies[sky] === 'day'
              ? 'day-outdoors'
              : skies[sky]!,
      })
    controls.vintage!.update(lighting(sky))
    stage.setLook3D({ edges })
    if (
      controls.active() === 'vintage' &&
      (vertexLight === 'lamps' || vertexLight === 'painted' || vertexLight === 'both')
    )
      stage.setLook3D({ lighting: painted ? 'painted' : 'retro', painted: { vertexLamps: vertexLight !== 'painted' } })
    const pixel = query.get('pixel')
    if (controls.active() !== 'plain' && (pixel === 'low' || pixel === 'high')) {
      const { gridLines, filters } = pixel === 'low' ? vintageLowPixel : vintageHighPixel
      stage.setLook3D({ gridLines: gridLines!, filters })
    }
    if (controls.active() !== 'plain' && query.get('grid') === '1')
      stage.setLook3D({ vertexSnap: 120, affineWarp: 0.75, ditherFades: true })
    const shadows = query.get('shadows')
    const globalLight = query.get('globalLight')
    const specular = query.get('specular')
    const disks = query.get('splats') === 'disk'
    if (disks)
      stage.setLook3D({
        splatFootprint: 'disk',
        edges: true,
        outline: { colour: '#264653', depthShare: 0.03, depthFloor: 0.01 },
      })
    const seams = query.get('seams') === '1'
    const distance = controls.active() === 'vintage' && query.get('lines') === 'distance'
    const volumes = query.get('volumes') === '1'
    const culling = query.get('gpuCulling') === '1'
    if (
      rectangles ||
      pavingMode === 'lobes' ||
      depthOfField ||
      motionBlur ||
      spots ||
      recipe ||
      seams ||
      distance ||
      volumes ||
      specular ||
      reflections ||
      globalLight ||
      culling ||
      shadows
    ) {
      const passes = structuredClone(stage.look3D().passes)
      for (const [tier, level] of Object.entries(passes)) {
        if (pavingMode === 'lobes' && (tier === 'high' || tier === 'ultra')) level.materialLobes = true
        if (motionBlur && tier === 'ultra') level.motionBlur = motionBlur
        if (motionBlur && tier === 'high') level.motionBlur = 'photo'
        if (shadows === 'static') level.staticSunShadow = true
        if (shadows === 'soft' && (tier === 'high' || tier === 'ultra')) level.softShadows = true
        if (shadows === 'capsule' && tier !== 'low') level.capsuleShadows = 8
        if (tier === 'high' || tier === 'ultra') {
          if (rectangles) level.areaLights = rectangles === 'on' ? 1 : 0
        }
        if (tier !== 'low' && spots) level.lightCookies = masks === 'on'
        if (depthOfField && tier !== 'low') level.depthOfField = tier === 'ultra' ? depthOfField : 'photo'
        if (tier !== 'low' && culling) level.gpuCulling = true
        if ((tier === 'high' || tier === 'ultra') && (globalLight === 'probes' || globalLight === 'screen'))
          level.globalLight = tier === 'high' ? 'probes' : globalLight
        if (tier !== 'low' && (specular === 'aa' || specular === 'bent')) {
          level.specularAntiAliasing = true
          level.specularOcclusion = specular === 'bent'
        }
        if (probes && tier !== 'low') level.reflections = 'probes'
        if (recipe) level.materialPasses = requested === 'off' ? 0 : 1
        if (tier === 'high' || tier === 'ultra') {
          if (reflections === 'screen' || reflections === 'planar') level.reflections = reflections
          if (reflections === 'planar') level.views = 1
        }
        if (volumes) level.fogVolumes = tier === 'low' ? 2 : 3
        if (seams) level.outlineSeams = true
        if (distance)
          level.lineDistance = { near: 3.45, far: 3.9, farScale: 0.5, ...(disks && { step: 8, maxRate: 0 }) }
      }
      stage.setLook3D({ passes })
    }
    engine.apply(stage)
    if (lens.length || deband) {
      const filters = stage.look3D().filters.filter((entry) => !lens.some(({ name }) => name === entry.name))
      const grade = filters.findIndex((entry) => entry.name === 'grade')
      if (grade >= 0 && (deband === 'off' || deband === 'light' || deband === 'strong')) {
        const entry = filters[grade]!
        filters[grade] = { ...entry, settings: { ...(entry.settings as Record<string, core.Json>), deband } }
      }
      for (const { name } of lens) {
        const strength = core.clamp(Number(query.get(name)) || 0)
        filters.push({ name, id: name.toLowerCase(), settings: { strength }, on: true })
      }
      stage.setLook3D({ filters })
    }
  }
  function lighting(index: number): Partial<LookOptions> {
    const atmosphere = skies[index]!
    const lamp = studio.atmospherePresets[atmosphere]!.gains.exterior
    const strength = [1.05, 0.46, 0.08, 0.1, 0.2][index]!
    return {
      lightField,
      contactPools,
      sun: { sunKey: atmosphere, direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength, shadowRadius: 7 },
      lamps: lamps.map(({ position3D, floor }, seed) => {
        const radius = floor ? 3.5 : 3.3
        if (!showcase)
          return { ...pointLight(position3D, 'none', lamp * 1000, radius, [1, 0.61, 0.24]), shadow: comparing }
        return {
          ...pointLight(position3D, 'none', 2200, radius, [1, 0.52, 0.14]),
          shadow: comparing,
          axis3D: floor ? at(0, -1, 0) : at(0, 0, -1),
          cone: { inner: 0.8, outer: 0.52 },
          ...(spots && {
            profile: [1, 1, 0.65, 0],
            cookie: [
              [1, 0, 1],
              [1, 0, 1],
              [0, 1, 0],
            ],
          }),
          flicker: { amount: 0.08, speed: 0.7, seed },
        }
      }),
    }
  }
  function status() {
    if (comparing) return { ...engine.status(stage), look: controls.active() }
    const surface = splat ? 'splat' : 'mesh'
    const suffix = !shortLandscape() && edges ? 'Edges' : ''
    const { textures } = stage.look3D()
    return { textures, look: controls.active(), sky: skies[sky]!, surface: surface + suffix }
  }
  const courtyard = (background?: boolean): core.GameDefinition<{}> =>
    core.defineGame<[], {}>({
      traits: [],
      kinds: [],
      versions: [],
      start(_, simulation) {
        if (!recipe && background === undefined) Object.assign(feet[0]!, stagePlace3D(simulation, 'watchman'))
        if (background === undefined && rectangles)
          studio.changeObject3D(simulation, 'mist-box', {
            components: {
              light3D: {
                type: 'area',
                id: 'panel',
                width: 3,
                height: 0.6,
                colour: '#ffd09a',
                lumens: 6000,
                range: 8,
                position3D: at(0, 1, 0),
                direction3D: at(0, -1, -0.5),
              },
            },
          })
        if (background === undefined && reflections === 'planar')
          studio.changeObject3D(simulation, 'mist-sphere', {
            position3D: { x: 4, y: 1.25, z: 2.45 },
            components: { mirror3D: { size2D: [3.4, 2.3], strength: 1, roughness: 0 } },
          })
        if (background === undefined && query.get('lightVolumes') === '1') {
          for (const [id, shape] of [
            ['mist-box', 'beam'],
            ['mist-sphere', 'halo'],
            ['mist-cone', 'cone'],
          ] as const)
            studio.changeObject3D(simulation, id, {
              position3D: { y: shape === 'halo' ? 1.6 : 2.7 },
              components: { lightVolume3D: { shape, length: 3, radius: 0.72, strength: 0.7, colour: [1, 0.64, 0.28] } },
            })
        }
        const world = simulation.entities
        for (const [i, id] of figures.entries()) scene.spawnFigure(world, id, { position3D: feet[i]! })
        scene.stepFigures(world)
        return {}
      },
      systems: {
        onTick: [
          (simulation) => {
            const state = simulation.state
            if (controls.toggle(simulation)) select()
            if (comparing) {
              engine.tick(stage, simulation, 'atmosphere', 'surface')
              if (core.wasPressed(simulation, 'edges')) engine.cycle(stage, 'edges')
              if (core.wasPressed(simulation, 'textures')) engine.cycle(stage, 'palette')
            } else if (controls.active() !== 'plain' && core.wasPressed(simulation, 'textures'))
              stage.setLook3D({ textures: stage.look3D().textures === 'source' ? 'palette' : 'source' })
            if (!comparing)
              for (const action of ['atmosphere', 'edges', 'surface'])
                if (core.wasPressed(simulation, action)) select(action)
            const turns = scene.lookTurns(speed, scene.readLook(simulation), settings, core.secondsFromTicks(1))
            for (const turn of Object.values(turns)) {
              yaw += (turn.x * Math.PI) / 180
              pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
            }
            if (core.wasPressed(simulation, 'recenter')) yaw = pitch = speed.x = speed.y = 0
            tick = core.gameTick(state)
          },
        ],
        onPrepare: [
          (simulation, renderer) => {
            const live = background === undefined
            if (live && depthOfField && (previewFocus || stage.quality3D() < (depthOfField === 'always' ? 3 : 2))) {
              stage.looks?.setQuality(depthOfField === 'always' ? 'ultra' : 'medium')
              previewFocus = false
            }
            if (live && reflections === 'planar' && stage.quality3D() < 3) stage.quality(3)
            const angle = (live ? -yaw : 0) - 0.035
            const position3D = at(
              4 + Math.sin(angle) * 3.43,
              1.36 - 3 * (live ? pitch : 0),
              3.7 + Math.cos(angle) * 3.43,
            )
            const shift = live && shortLandscape() ? 1.3 : live && innerWidth < 400 ? -0.44 : 0
            const height = live && innerWidth < 400 ? 1.58 : live && innerHeight > innerWidth ? 0.76 : 0.97
            const target3D = at(4 + shift * Math.cos(angle), height, 3.7 - shift * Math.sin(angle))
            studio.camera(renderer, {
              position3D,
              target3D,
              near: 0.1,
              far: 35,
              ...(cameraSky && { atmosphere: skies[sky]! }),
              ...(physical && { physical }),
              ...(depthOfField && { focusDistance, focusStrength, cutscene: depthOfField === 'photo' }),
            })
            if (recipe)
              studio.drawBox(renderer, {
                position3D: at(4, 0.62, 3.7),
                scale3D: at(2.6, 1.24, 0.12),
                color: '#526579',
                owner: 60000,
              })
            const poses = [...simulation.query(scene.pose)]
            for (const [i, id] of figures.entries())
              if (recipe || !background || i)
                studio.drawFigure(renderer, id + (live && splat ? '-splat' : ''), poses[i]!.get(scene.pose)!, {
                  owner: 60001 + i,
                  ...(recipe &&
                    !splat && { material: recipe, instanceUniforms: { 0: recipeStrength, 1: recipeStrength } }),
                })
          },
        ],
      },
    })
  const points = spots
    ? lighting(sky).lamps!
    : lamps.map(({ position3D }) =>
        Object.assign(pointLight(position3D, 'exterior', position3D.z > 4 ? 4300 : 1300, 3.6, [1, 0.48, 0.16]), {
          shadow: comparing,
        }),
      )
  const controls = lookControls()
  let stage: studio.Stage3D
  const skies3D = await Promise.all(
    skies.map(async (station) =>
      core.contentValue(studio.atmosphere, await (await readAsset('content/vintage-' + station + '.json')).json()),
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
        filters: lens,
        looks: [
          look,
          createLook(modern, { scene: builtScene, lightField, lamps: points, contactPools, palette }),
          studio.plainLook(),
        ],
      }),
      galleryTools(tools, (view, options) => {
        const canvas = document.createElement('canvas')
        const inspect = vintageInspection({ ...options, canvas }, builtScene, views, courtyard, 60001)
        Object.assign(tools, { inspect })
        stage = view
        controls.connect(stage)
        if (motionBlur) stage.looks?.setQuality(motionBlur === 'always' ? 'ultra' : 'high')
        select()
        if (query.get('textures') === 'palette') stage.setLook3D({ textures: 'palette' })
        stage.hudValues = status
      }),
    ],
  })
}

await start()
