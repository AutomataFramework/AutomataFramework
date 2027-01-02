import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bakedSkyFrame } from './characterization/baked-sky.ts'
import { bakes } from './characterization/bakes.ts'
import { compare, compareCardFrame, compareFrame } from './characterization/compare.ts'
import { lateCardPasses } from './characterization/driver.ts'
import { measure, withBuild } from './characterization/games.ts'
import { recordPipelines } from './characterization/pipelines.ts'
import { journeys, publicApi } from './characterization/inventory.ts'

const shafts = (line: string) => line.includes(' | light-shafts | ') || line.includes(' | SHAFTS | ')
const area = (line: string) => line.includes(' | AREA_LIGHTS | ')
const lightingUpgrades = (line: string) =>
  / \| (SPOT_CONES|LAMP_PICTURES|SOFT_SUN|CAPSULES|bone and contact occlusion|planar mirror) \| /.test(line)
const overlay = (line: string) => line.includes(' | PASS_COLOUR | ')
const stationMaterials = (line: string) =>
  line.includes(' | runtime decals | ') || (overlay(line) && line.includes(' | HDR | '))
const surfaceFinish = (line: string) => / \| (SURFACE_LAYERS|WEATHERING|MATERIAL_LOBES) \| /.test(line)
const surfaceDetail = (line: string) => / \| (PARALLAX|DETAIL_MAP|TRIPLANAR|BROKEN_TILING) \| /.test(line)
const lens = (line: string) => / \| (chromatic aberration|lens flare|strong deband|motion-blur) \| /.test(line)
const particle = (line: string) => line.startsWith('webgpu | particle ')
const lightingProgram = (line: string) =>
  / \| (SCREEN_ALBEDO|GLOBAL_PROBES|LOCAL_PROBES|SPECULAR_AA|IBL|BAKED_SKY|BAKED_LIGHTMAP|BICUBIC_LIGHTMAP|REFLECTIVE|screen reflections|reflection blend|depth bounds|reduce depth bounds|depth-half|depth-quarter) \| /.test(
    line,
  )
const geometryProgram = (line: string) => / \| (DETAIL_MASK|WIND|visibility cull) \| /.test(line)
const unifiedProgram = (line: string) =>
  / \| forward \w+ (height fog|distance fog|froxel) \| /.test(line) ||
  line.includes(' | SCATTERING_SKY | ') ||
  / \| (SHADOW_ATLAS|SUN_OFF|SUN_MAP|NO_SHADOWS|RETRO_WATER) \| /.test(line) ||
  / \| (FILM_LINEAR|SCREEN_NORMAL|SNAPPED_HISTORY|VERTEX_SNAP|AFFINE_WARP|BLEND_FADES|DITHER_FADES) \| /.test(line) ||
  (line.includes(' | modern clear and water | ') && line.includes(' | DISPLAY | ')) ||
  line.includes(' | PAINTED | ') ||
  (line.includes(' | PHYSICAL | ') && line.includes(' | PAINTED_LIGHT | '))
const paintedProgram = (line: string) => /\b(PAINTED_LIGHT|VERTEX_LAMPS)\b/.test(line)
const changedProgram = (line: string) => {
  const name = line.split(' | ')[1] ?? ''
  return (
    name.endsWith(' splat') ||
    /^(plain|forward) (mesh|splat) surface \{/.test(name) ||
    (name === 'lit surface' && / \| lit surface \| (PICTURE \| )?blend none /.test(line)) ||
    (name === 'plain look' && /EDGES|SEAMS/.test(line)) ||
    [
      'colourMatrix',
      'screen finish',
      'retro finish',
      'automata look',
      'vintage screen',
      'modern late cards',
      'modern ambient occlusion',
      'modern blur',
    ].includes(name) ||
    (name === 'modern colour copy' && line.includes(' | OCCLUSION | ')) ||
    /^(forward (sprite|scene|mesh|decal|rain|pond)|modern (clear and water|light clusters))/.test(name)
  )
}
const parallelComposite = (line: string) =>
  line.includes(' | modern composite | ') && line.includes(' | ORTHOGRAPHIC | ')
const cloud = (line: string) => line.includes(' | CLOUD_SHADOW | ')
const pixel = (line: string) => line.includes(' | vintage pixel | ') || line.includes(' | PIXEL_GRID | ')
const paletteVariant = (line: string) =>
  /^(webgpu|webgl2) \| (palette grid|palette snap \| (TABLE|DITHER)) \| /.test(line)
const radialLight = (line: string) =>
  /^(webgpu|webgl2) \| (groundShadowShader2D|radialShadowShader2D|lightReceiverShader2D|lightShader2D) \| /.test(line)
const baseline = 'tests/characterization'
const [mode, output] = process.argv.slice(2)
if (mode === '--shafts' && output) {
  const file = join(baseline, 'frames-m4b-5.snap')
  const snapshot = JSON.parse(readFileSync(file, 'utf8'))
  for (const renderer of ['webgpu', 'webgl2']) {
    const modes = ['baseline', 'screen', 'off', 'froxel']
    const shots = ['physical', 'retro'].flatMap((lighting) => modes.map((shot) => lighting + '-' + shot))
    for (const shot of [...shots, 'station-6']) {
      const key = renderer + '/light-shafts-board/' + shot
      const previous = snapshot.frames[key]
      if (previous && (previous.unit !== 'M4B.5e' || previous.status !== 'provisional'))
        throw Error('Cannot replace frame ' + key)
      const {
        presented,
        width = 640,
        height = 360,
      } = JSON.parse(readFileSync(join(output, renderer + '-' + shot + '.json'), 'utf8'))
      snapshot.frames[key] = { status: 'provisional', unit: 'M4B.5e', renderer, width, height, presented }
    }
  }
  writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n')
} else if (mode === '--planar' && output) {
  const frames: Record<string, unknown> = {}
  for (const renderer of ['webgpu', 'webgl2']) {
    const rows = JSON.parse(readFileSync(join(output, renderer + '-planar.json'), 'utf8'))
    const modes = renderer === 'webgl2' ? ['modern-high', 'modern-high-hdr'] : ['modern-high']
    for (const shot of modes) {
      const { presented } = JSON.parse(readFileSync(join(output, renderer + '-' + shot + '.json'), 'utf8'))
      rows.push({ lighting: 'physical', mode: shot, presented })
    }
    for (const { lighting, mode: shot, presented } of rows) {
      frames[[renderer, lighting, shot].join('-')] = {
        status: 'provisional',
        unit: 'M4B.5d',
        renderer,
        width: 640,
        height: 360,
        presented,
      }
    }
  }
  if (Object.keys(frames).length !== 21) throw Error('Capture both planar mirror boards before recording.')
  const file = join(baseline, 'frames-m4b-5.snap')
  const snapshot = JSON.parse(readFileSync(file, 'utf8'))
  for (const [key, frame] of Object.entries(frames)) {
    const previous = snapshot.frames[key]
    if (previous && (previous.unit !== 'M4B.5d' || previous.status !== 'provisional'))
      throw Error('Cannot replace frame ' + key)
    snapshot.frames[key] = frame
  }
  writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n')
} else if ((mode === '--lens-frames' || mode === '--particle-frames') && output) {
  const [phase, suffix, feature, unit] =
    mode === '--lens-frames' ? ['6', 'lens', 'lens', 'M4B.6d'] : ['7', 'behaviors', 'particles', 'M4B.7b']
  const file = join(baseline, 'frames-m4b-' + phase + '.snap')
  const snapshot = JSON.parse(readFileSync(file, 'utf8'))
  for (const renderer of ['webgpu', 'webgl2']) {
    const rows = JSON.parse(readFileSync(join(output, renderer + '-' + suffix + '.json'), 'utf8'))
    for (const { lighting, mode: effect, width = 640, height = 360, presented } of rows) {
      const key = [renderer, lighting, feature, effect].join('-')
      if (snapshot.frames[key] && snapshot.frames[key].status !== 'provisional') throw Error('Approved frame ' + key)
      snapshot.frames[key] = { status: 'provisional', unit, renderer, width, height, presented }
    }
  }
  writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n')
} else if (mode === '--times' && output) {
  const { chromium, times } = await withBuild((directory) => measure(directory, true))
  writeFileSync(output, JSON.stringify({ chromium, platform: process.platform, times }, null, 2) + '\n')
} else {
  if (mode && mode !== '--record' && mode !== '--three')
    throw Error(
      'Use --record, --three, --times <path>, --planar <path>, --shafts <path>, --lens-frames <path>, --particle-frames <path> or no arguments',
    )
  if (mode === '--record') mkdirSync(baseline, { recursive: true })
  function check(name: string, result: unknown) {
    const file = join(baseline, name + '.snap')
    if (mode === '--record') writeFileSync(file, JSON.stringify(result, null, 2) + '\n')
    else compare(name, JSON.parse(readFileSync(file, 'utf8')), result)
    console.log(name, mode === '--record' ? 'recorded' : 'matched')
  }
  await withBuild(async (directory) => {
    if (mode === '--record') await recordPipelines(directory)
    for (let run = 1; run <= (mode === '--three' ? 3 : 1); run++) {
      console.log('Characterization run ' + run)
      check('api', publicApi())
      check('journeys', journeys())
      const { digests, stamps } = bakes(directory)
      // Beacon Bay copies the test game's sounds, just like the levels preview.
      for (const [path, digest] of Object.entries(digests)) {
        if (!path.startsWith('levels/sounds/')) continue
        const copy = path.replace('levels/', 'beacon-bay/')
        compare(copy, digest, digests[copy])
        delete digests[copy]
      }
      check('digests', digests)
      check('stamps', stamps)
      // oxlint-disable-next-line no-await-in-loop -- compare three sequential runs on the same build.
      const { chromium, states, findings, frames, shaders: compiled } = await measure(directory, false)
      check('shaders-m4b-4e', compiled.filter(stationMaterials))
      check('shaders-m4b-4d', compiled.filter(surfaceFinish))
      check('shaders-m4b-4c', compiled.filter(surfaceDetail))
      check('shaders-m4b-5e', compiled.filter(shafts))
      check('shaders-m4b-5b', compiled.filter(area))
      check('shaders-m4b-5', compiled.filter(lightingUpgrades))
      const programs = compiled.filter(
        (line) =>
          !shafts(line) &&
          !stationMaterials(line) &&
          !area(line) &&
          !lightingUpgrades(line) &&
          !surfaceDetail(line) &&
          !surfaceFinish(line),
      )
      check('shaders-m4b-4', programs.filter(overlay))
      const effects: string[] = JSON.parse(readFileSync(join(baseline, 'shaders-m4b-7.snap'), 'utf8'))
      const volumes = effects.filter((line) => line.includes(' | light volume '))
      check('shaders-m4b-7', [...volumes, ...programs.filter(particle)])
      const camera: string[] = JSON.parse(readFileSync(join(baseline, 'shaders-m4b-6.snap'), 'utf8'))
      const focus = camera.filter((line) => line.includes(' | depth-of-field | '))
      check('shaders-m4b-6', [...programs.filter(lens), ...focus])
      check('shaders-m4b-3', programs.filter(geometryProgram))
      const existing = programs.filter(
        (line) => !geometryProgram(line) && !particle(line) && !overlay(line) && !lens(line),
      )
      check('shaders-m4b-2', existing.filter(lightingProgram))
      const previousPrograms = existing.filter((line) => !lightingProgram(line))
      check('shaders-unify', previousPrograms.filter(unifiedProgram))
      const priorPrograms = previousPrograms.filter((line) => !unifiedProgram(line))
      const shaders = priorPrograms.filter((line) => !paintedProgram(line))
      check('states', states)
      check('plain-data', findings)
      const approved = JSON.parse(readFileSync(join(baseline, 'frames.snap'), 'utf8'))
      const current = JSON.parse(readFileSync(join(baseline, 'frames-m4a-0.snap'), 'utf8'))
      const legacy = JSON.parse(readFileSync(join(baseline, 'frames-a-24d.snap'), 'utf8'))
      const expected = {
        ...legacy.frames,
        coplanar: approved.frames.coplanar,
        corners: approved.frames.corners,
        'tinted-glass': approved.frames['tinted-glass'],
        starter: approved.frames.starter,
        shell: approved.frames.shell,
      }
      const host = process.platform === 'darwin' && process.arch === 'arm64' ? current.darwinArm64 : {}
      for (const name of Object.keys(current.frames)) {
        const entry = current.frames[name]
        if (!('frame' in entry || 'passes' in entry)) continue
        if (name in legacy.frames) {
          const first = current.history[name] ?? entry
          compare(name + '.replaces', legacy.frames[name].presented, first.replaces)
        }
        if (
          mode === '--record' &&
          'frame' in entry &&
          !host[name] &&
          !lateCardPasses.has(name) &&
          !bakedSkyFrame(name, entry.frame)
        )
          entry.frame = frames[name]
        const { status: _status, unit: _unit, replaces: _replaces, ...record } = entry
        expected[name] = entry.frame ?? record
      }
      compare('frames-a-24d.chromium', legacy.chromium, chromium)
      compare('frames.names', Object.keys(expected).toSorted(), Object.keys(frames).toSorted())
      const cards = JSON.parse(readFileSync(join(baseline, 'frames-m4a-1.snap'), 'utf8'))
      compare('frames-m4a-1.chromium', cards.chromium, chromium)
      compare('frames-m4a-1.names', [...lateCardPasses.keys()].toSorted(), Object.keys(cards.frames).toSorted())
      for (const name of Object.keys(expected)) {
        const path = 'frames.' + name
        const sky = bakedSkyFrame(name, cards.frames[name] ?? expected[name])
        if (sky) compareFrame(path, sky, frames[name])
        else if (lateCardPasses.has(name))
          compareCardFrame(path, expected[name].presented, cards.frames[name], frames[name])
        else compareFrame(path, expected[name], frames[name], host[name])
      }
      console.log('frames-m4a-1 matched')
      check('frames-m4a-0', { ...current, chromium })
      const atmosphere: string[] = JSON.parse(readFileSync(join(baseline, 'shaders-m4b-1.snap'), 'utf8'))
      compare('cloud shadows', atmosphere.filter(cloud), shaders.filter(cloud))
      // Without a fog binding both camera projections must produce identical composite programs.
      const earlier = shaders.filter((line) => !pixel(line) && !cloud(line) && !parallelComposite(line))
      compare(
        'orthographic composite without fog',
        earlier.filter((line) => line.includes(' | modern composite | ')),
        shaders.filter(parallelComposite).map((line) => line.replace(' | ORTHOGRAPHIC', '')),
      )
      const previous: string[] = JSON.parse(readFileSync(join(baseline, 'shaders-a-24d.snap'), 'utf8'))
      const original: string[] = JSON.parse(readFileSync(join(baseline, 'shaders.snap'), 'utf8'))
      compare(
        'shaders-a-24d',
        previous.filter((line) => !changedProgram(line)),
        earlier.filter((line) => !changedProgram(line) && !radialLight(line) && !paletteVariant(line)),
      )
      compare('shaders', original.filter(radialLight), shaders.filter(radialLight))
      check('shaders-m4a-0', earlier)
      check(
        'shaders-m4b-0',
        priorPrograms.filter((line) => !cloud(line) && (pixel(line) || paintedProgram(line))),
      )
    }
  })
}
