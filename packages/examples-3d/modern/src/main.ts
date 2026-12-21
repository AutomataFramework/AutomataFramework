import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { automataBase3D } from '@automataframework/base-3d'
import * as modern from '@automataframework/modern-3d'
import { startGame } from '@automataframework/shell'
import { sectorsKinds3D } from '../../../build-3d/src/features/plan-schema/schema.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const fetchBlob = async (path: string) => (await fetch(path)).blob()
const built = async (name: string) => new Uint8Array(await (await fetchBlob('built/hall/' + name)).arrayBuffer())
const lightField = modern.windowedIrradiance3D(studio.readLightField3D(await built('light.bin')))
const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
const materials: Record<string, Partial<modern.Material3D>> = { glow: { albedo: [1, 0.36, 0.09], emissive: 1 } }
const spheres = modern.calibrationRows3D(at(4.5, 1.17, 0.52), 1000, materials)
const { owners } = JSON.parse(await (await fetchBlob('built/hall/world.json')).text())
const meshes = shell.meshes.filter((mesh) => mesh.owner !== owners['terrace-2'])
const interior = meshes.filter((m) => m.positions.every((v, i) => i % 3 !== 2 || (v >= 0 && v <= 8)))
const baked = modern.corridorLightmap3D(lightField, interior, 4.5, 8)
const bakedMeshes = new Map(interior.map((mesh) => [mesh, baked]))
materials.wood = { albedo: [0.2, 0.09, 0.04] }
materials.slate = { albedo: [0.23, 0.27, 0.32] }
const position = at(8.15, 1.45, 3.45)
const points = [{ position3D: position, colour: [1, 0.36, 0.09], lumens: 1450, range: 2.6, shadow: true }]
meshes.push(modern.calibrationSphere3D(position, 0.09, 'glow', 2000))
const sun = { direction: at(-0.65, 1, -0.25), kelvin: 5900, lux: 95000 }
const film: modern.Film3D = { manualEV100: modern.referenceEV3D }
const water: modern.Water3D = { bounds: [1, -4.95, 4.2, -0.22], height: 0.21 }
const look = modern.modernPhase1aPipeline3D({ lightField, materials, bakedMeshes, points, sun, film, water })
const open = studio.openStage3D({ looks: [look], scene: { meshes: meshes.concat(spheres) } })
const id = automataBase3D[0]!.id
const settings = scene.cameras3D().look
let stage: Awaited<ReturnType<typeof open>>
const tier = () => modern.modernTier3D(stage.quality3D(), stage.rendererName3D() === 'webgpu')
function stride(progress: number): scene.PoseLayer3D {
  return ({ rotations }, { joints }) => {
    const phase = progress * Math.PI * 6
    for (const [index, joint] of joints.entries()) {
      const side = joint.name.endsWith('Left') ? 1 : -1
      const swing = side * Math.sin(phase)
      const knee = 0.5 * Math.max(0, side * Math.cos(phase))
      const angles: Record<string, number> = { upperLeg: -0.44 * swing, lowerLeg: knee, upperArm: 0.28 * swing }
      const angle = angles[joint.name.replace(/(Left|Right)$/, '')]
      if (!angle) continue
      const { x, y, z, w } = joint.rotation3D
      const a = Math.sin(angle / 2),
        b = Math.cos(angle / 2)
      rotations.splice(index * 4, 4, x * b + w * a, y * b - z * a, z * b + y * a, w * b - x * a)
    }
  }
}
const moods = Object.keys(modern.moods3D) as (keyof typeof modern.moods3D)[]
const view = { mood: moods[0]!, yaw: 0, pitch: 0, progress: 0, x: 0, splat: false, sun: false }
const initial = () => ({ ...view, station: 'Bay', tier: '', walking: false, speed: { x: 0, y: 0 } })
const game: core.Game<ReturnType<typeof initial>> = {
  init(_, world) {
    scene.spawnFigure3D(world, id, { position3D: at(4.5, 0, -0.62) })
    scene.stepFigures3D(world)
    return initial()
  },
  update(state) {
    const { world, game: player } = state
    if (core.wasPressed('mood')) player.mood = moods[(moods.indexOf(player.mood) + 1) % moods.length]!
    if (core.wasPressed('tier')) stage.quality(([2, 3, 1] as const)[stage.quality3D() - 1]!)
    if (core.wasPressed('walk')) {
      player.sun = player.progress === 1
      player.walking = !player.walking && player.station === 'Bay'
    }
    if (core.wasPressed('splat')) player.splat = !player.splat
    if (core.wasPressed('recenter')) player.yaw = player.pitch = player.speed.x = player.speed.y = 0
    const turns = scene.lookTurns3D(player.speed, scene.readLook3D(), settings, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      player.yaw += (turn.x * Math.PI) / 180
      player.pitch = core.clamp(player.pitch + (turn.y * Math.PI) / 180, -0.32, 0.47)
    }
    const [x, y] = core.stick('move')
    player.x = core.clamp(player.x + x * 0.035, -0.68, 0.68)
    if (y) player.walking = y > 0
    player.progress = core.clamp(player.progress + (player.walking ? 1 : -1) / 48)
    const z = (player.sun ? -2.8 : -0.62) + player.progress * (player.sun ? 6.18 : 4)
    const position3D = at(4.5 + player.x + 2.5 * player.progress ** 2, 0, z)
    scene.placeFigure3D(world.queryFirst(scene.pose3D)!, { position3D })
    scene.stepFigures3D(world, () => (player.progress > 0 && player.progress < 1 ? [stride(player.progress)] : []))
    player.station = z < 0 ? (player.sun ? 'Sun' : 'Bay') : 'Hall'
    player.tier = tier()
    return state
  },
  draw({ world, tick, game: { mood, progress, x, yaw, pitch, splat, sun: outside } }) {
    Object.assign(film, modern.moods3D[mood])
    film.time = core.secondsFromTicks(tick)
    film.lessMotion = !!core.motionLevel()
    film.jitter = outside || progress > 0 || mood !== 'day'
    const aspect = stage.canvas.width / stage.canvas.height
    const z = outside ? -2.8 + progress * 6.18 : 0.15 + progress * 3.23,
      centre = 4.5 + x + progress * (aspect > 2.4 ? 1.76 : 1.04)
    const bay = outside ? 2.72 : aspect > 2.4 ? 6.25 : core.clamp(4.5 / aspect, 4.78, 5.0)
    const radius = bay + (4.15 - bay) * progress
    studio.camera3D({
      fieldOfView: outside ? 56 - 20 * progress : 36,
      position3D: at(centre + radius * Math.sin(yaw), (outside ? 2.15 : 1.26) + pitch * 3, z + radius * Math.cos(yaw)),
      target3D: at(centre, outside ? 1.12 : aspect > 2.4 ? 0.79 + progress * 0.29 : aspect < 1 ? 1.85 : 1.08, z),
    })
    const pose = world.queryFirst(scene.pose3D)!.get(scene.pose3D)!
    studio.drawFigure3D(id + (splat ? '-splat' : ''), pose, { owner: 60001 })
  },
}
startGame(game, {
  extensions: [{ name: 'gallery', kinds: { ...scene.figureKinds3D, ...sectorsKinds3D } }],
  stage: async (options) => {
    stage = await open(options)
    const { limitPixelRatio, quality, readTargets3D: read, rendererName3D: renderer } = stage
    stage.limitPixelRatio = () => limitPixelRatio(modern.modernTiers3D[tier()].pixelRatio)
    stage.quality = (level) => {
      quality(level)
      limitPixelRatio(modern.modernTiers3D[tier()].pixelRatio)
    }
    Object.assign(globalThis, { __automata3D: { look, points, read, renderer, film } })
    return stage
  },
})
