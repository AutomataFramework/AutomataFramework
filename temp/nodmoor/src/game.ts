import { type GameDefinition, defineGame } from '@automataframework/core'
import { module3D } from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { groundPicture, pictures as painted, waves } from './build/paint.ts'
import { buildWorld } from './build/world.ts'
import { type Shown, show, useTextures } from './draw/scene.ts'
import { placeOf, places } from './places/index.ts'
import type { Night, PlayView } from './rules/state.ts'
import { startFolk, wander } from './rules/folk.ts'
import { dream } from './rules/dream.ts'
import { orbit } from './rules/orbit.ts'
import { sing } from './rules/voices.ts'
import { walk } from './rules/walk.ts'

const testing = Boolean(import.meta.env?.VITE_WATCH)
/** Only a test build starts where the address says, such as `?place=marsh&x=13&z=33&worn=lamp`. */
function startAt(): Partial<Night> {
  if (!testing) return {}
  const { place, x, z, worn } = Object.fromEntries(new URLSearchParams(globalThis.location.search)) as Record<
    string,
    string
  >
  if (!place) return {}
  return {
    place: placeOf(place as never),
    x: Number(x),
    z: Number(z),
    ...(worn && { worn: worn as never, found: [worn as never] }),
  }
}
/** Only a test build says where Oti is, so that a coded player can press the keys. */
const tell = ({ game }: PlayView) => void Object.assign(globalThis, { night: game })

/** Walk a dream that loops back on itself, and bring five keepsakes home before morning. */
export function nodmoor(seen = false): GameDefinition<Night> {
  // A test that plays without a screen has no use for the solid world.
  const drawn = seen ? places : []
  const world = buildWorld(drawn)
  const shown: Shown = { world }
  const pictures = {
    ...painted,
    ...Object.fromEntries(drawn.map((place) => [place.id + '-ground', groundPicture(place)])),
  }
  useTextures(pictures)
  const look = vintageLook({
    scene: world.scene,
    opacity: world.opacity,
    textures: { ...pictures, water: waves[0]! },
    sun: {
      sunKey: 'night',
      direction3D: { x: -0.5, y: 0.9, z: 0.42 },
      colour: [0.5, 0.82, 1],
      strength: 0.5,
      shadowRadius: 13,
    },
    ready: (controls) => {
      shown.controls = controls
    },
  })
  return defineGame<[], Night>({
    traits: [],
    kinds: [],
    versions: [],
    modules: [module3D({ looks: [look] })],
    start: () => ({
      place: placeOf('room'),
      x: 18.6,
      z: 20.4,
      high: 0,
      face: 0,
      stride: 0,
      wading: false,
      worn: 'plain',
      changed: -100,
      found: [],
      given: [],
      morning: false,
      seen: 0,
      song: '',
      behind: { x: 0, z: 0 },
      rings: [],
      turn: 0,
      yaw: 0,
      folk: startFolk(),
      ...startAt(),
    }),
    systems: { onTick: [orbit, dream, walk, wander, sing], onPrepare: [show(shown), ...(testing ? [tell] : [])] },
  })
}
