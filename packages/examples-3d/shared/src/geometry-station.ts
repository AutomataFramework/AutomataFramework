import {
  clamp,
  firstUid,
  defineGame,
  secondsFromTicks,
  stick,
  wasPressed,
  type Manifest,
  type QualityLevel,
} from '@automataframework/core'
import { camera, drawModel, module3D, readBuiltScene, readLightField, type Stage3D } from '@automataframework/3d'
import { createLook, modern, vintage } from '@automataframework/3d/look'
import { cameras3D, lookTurns, readLook } from '@automataframework/3d/scene'
import { readAsset, startGame } from '@automataframework/shell'
import { galleryTools } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'

const tiers = ['low', 'medium', 'high', 'ultra'] as const
const urns = [
  [2, 1],
  [5, 1],
  [1, 3],
  [6, 3],
  [2.65, 4],
  [4.9, 5],
  [1.15, 6.5],
  [5.85, 6.5],
] as const

async function gardenFiles() {
  const manifest: Manifest = await (await readAsset('automata.json')).json()
  manifest.content = manifest.content.filter(({ kind }) => !['sectors3D', 'figure3D', 'atmosphere3D'].includes(kind))
  manifest.content.push(
    { id: 'garden', uid: firstUid('sectors3D', 'garden'), kind: 'sectors3D', path: 'geometry/garden.json' },
    { id: 'breeze', uid: firstUid('atmosphere3D', 'breeze'), kind: 'atmosphere3D', path: 'geometry/breeze.json' },
  )
  manifest.assets = [
    { id: 'brass', uid: firstUid('model3D', 'brass'), kind: 'model3D', path: 'geometry/brass.glb' },
    { id: 'urn', uid: firstUid('model3D', 'urn'), kind: 'model3D', path: 'geometry/urn.glb' },
  ]
  const files = new Blob([JSON.stringify(manifest)])
  return async (path: string) => (path === 'automata.json' ? files : (await readAsset(path)).blob())
}

export async function geometryStation(preview: URLSearchParams) {
  const read = await gardenFiles()
  const bytes = async (name: string) => new Uint8Array(await (await read('geometry/' + name)).arrayBuffer())
  const lightField = readLightField(await bytes('light.bin'))
  const scene = readBuiltScene(await bytes('shell.glb'), { light: lightField })
  const [x, y, z] = await (await readAsset('geometry/inlay.json')).json()
  const film = { time: 0 }
  const materials = {
    stone: { albedo: [0.13, 0.095, 0.065] },
    plaster: { albedo: [0.23, 0.29, 0.28] },
    brass: { albedo: [0.9, 0.48, 0.09], metallic: 0.6 },
  }
  const lighting = { scene, lightField, film, materials, time: () => film.time }
  const looks = [createLook(modern, lighting), createLook(vintage, lighting)]
  const controls = lookControls()
  let stage: Stage3D
  let selected = tiers.find((level) => level === preview.get('tier'))
  let tier: QualityLevel = 'medium'
  const enabled = { geometry: preview.get('compare') !== 'off', grass: preview.get('grass') !== 'off' }
  let option: keyof typeof enabled = 'geometry'
  function apply() {
    const passes = structuredClone(stage.look().passes)
    for (const level of tiers) {
      const settings = passes[level]
      settings.detailLevels = enabled.geometry
      settings.gpuCulling = enabled.geometry && level !== 'low'
      settings.grassBlades = enabled.grass ? (level === 'low' ? 1200 : 2030) : 0
    }
    stage.setLook({ passes, atmosphere: 'breeze', jitter: false })
  }
  const game = defineGame({
    modules: [
      module3D({ looks }),
      galleryTools({}, (surface) => {
        stage = surface
        controls.connect(stage)
        const { setQuality } = stage.looks!
        stage.looks!.setQuality = (level) => {
          tier = selected ?? level
          setQuality(tier)
        }
        apply()
        stage.hudValues = () => ({
          ...(controls.active() === 'modern' ? { tier } : { look: controls.active() }),
          option: 'option_' + option,
          setting: 'value_' + enabled[option],
        })
      }),
    ],
    start: () => ({ station: 'geometry', progress: 0, walking: false, yaw: 0, pitch: 0, speed: { x: 0, y: 0 } }),
    systems: {
      onTick: [
        (simulation) => {
          const player = simulation.state.game
          if (controls.toggle(simulation)) apply()
          if (wasPressed(simulation, 'tier')) {
            selected = tiers[(tiers.indexOf(tier) + 1) % tiers.length]!
            stage.looks!.setQuality(selected)
          }
          if (wasPressed(simulation, 'mood')) option = option === 'geometry' ? 'grass' : 'geometry'
          if (wasPressed(simulation, 'splat')) {
            enabled[option] = !enabled[option]
            apply()
          }
          if (wasPressed(simulation, 'walk')) player.walking = !player.walking
          const [, forward] = stick(simulation, 'move')
          if (forward) player.walking = forward > 0
          player.progress = clamp(player.progress + (player.walking ? 1 : -1) / 300)
          if (wasPressed(simulation, 'recenter')) player.yaw = player.pitch = player.speed.x = player.speed.y = 0
          const turns = lookTurns(player.speed, readLook(simulation), cameras3D().look, secondsFromTicks(1))
          for (const turn of Object.values(turns)) {
            player.yaw += (turn.x * Math.PI) / 180
            player.pitch = clamp(player.pitch + (turn.y * Math.PI) / 180, -0.47, 0.32)
          }
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const { game: player, tick } = simulation.state
          film.time = secondsFromTicks(tick)
          const { progress } = player
          const position3D = { x: 3.5 + 0.42 * Math.sin(progress * Math.PI), y: 1.1, z: 8.8 - 6.2 * progress }
          camera(renderer, {
            position3D,
            target3D: {
              x: position3D.x + 4 * Math.sin(player.yaw),
              y: 1.06 + player.pitch * 4,
              z: position3D.z - 4 * Math.cos(player.yaw),
            },
            fieldOfView: 58,
          })
          drawModel(renderer, 'brass', { position3D: { x, y, z }, owner: 10, material: 'brass' })
          for (const [index, [left, depth]] of urns.entries())
            drawModel(renderer, 'urn', {
              position3D: { x: left, y: 0, z: depth },
              owner: 20 + index,
              color: index % 3 === 0 ? '#195753' : '#91280d',
            })
        },
      ],
    },
  })
  startGame(game, { read })
}
