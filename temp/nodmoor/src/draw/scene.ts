// Puts one moment of the night on the screen.
import { type Renderer, clamp, gameTick, motionLevel } from '@automataframework/core'
import { camera, drawSprite3D, render } from '@automataframework/3d'
import type { PointLight, VintageControls } from '@automataframework/3d/vintage'
import { type buildWorld, spread } from '../build/world.ts'
import { waves } from '../build/paint.ts'
import { branches } from '../build/props.ts'
import { type Lamp, type Place, chance, tileAt, toward, waterLine, wrap } from '../place.ts'
import { places } from '../places/index.ts'
import { all } from '../rules/dream.ts'
import { faceOf } from '../rules/walk.ts'
import type { PlayView } from '../rules/state.ts'
import { eased, seen, thins, turnView, view } from './view.ts'
import { castFrom, facing, flatOnGround, shade, stand } from './figures.ts'

export type Shown = { world: ReturnType<typeof buildWorld>; controls?: VintageControls }
type Eye = { x: number; z: number; oti: { side: number; front: number } }
const ready = new WeakSet<object>()
const pitch = 0.56
const far = 12.5

const light = ({ x, y, z, colour, power, reach }: Lamp, place: number): PointLight => ({
  id: '',
  position3D: { x: x + place * spread, y, z },
  lamp: 'none',
  range: reach,
  colour,
  power: { retro: power, physical: power * 1000 },
  axis3D: { x: 0, y: 0, z: 0 },
  cone: { inner: 0, outer: 0 },
  shadow: false,
  reserved: [0, 0],
})

const sunrise = { colour: [1, 0.82, 0.56], strength: 1.5, from: [-0.62, 0.62, 0.62] } as const

/** Every copy of a thing that the camera can see. `front` and `side` are how far it stands from Oti, as the screen sees it. */
function* near<Thing extends { x: number; z: number }>(
  copies: readonly Thing[],
  place: Place,
  eye: { x: number; z: number; oti: { side: number; front: number } },
  /** How far past the edge of the picture a thing still shows. */
  over = 0,
) {
  const { wide } = place
  for (const thing of copies) {
    const [dx, dz] = [toward(eye.x, thing.x, wide), toward(eye.z, thing.z, wide)]
    // The place comes round again, so a second copy can show past the far edge.
    for (const x of [dx, dx > 0 ? dx - wide : dx + wide])
      for (const z of [dz, dz > 0 ? dz - wide : dz + wide]) {
        const { side, front } = seen(x, z)
        if (front > 8 + over || front < -24 - over || Math.abs(side) > 11 + over - front * 0.45) continue
        yield { thing, x: eye.x + x, z: eye.z + z, far: front, side: side - eye.oti.side, front: front - eye.oti.front }
      }
  }
}

export function show(shown: Shown) {
  let wave = -1
  let air = ''
  return (simulation: PlayView, renderer: Renderer) => {
    const { game } = simulation
    const now = gameTick(simulation)
    const still = motionLevel(renderer) === 0
    const place = places[game.place]!
    const stage = renderer.shared(render)
    if (!ready.has(stage)) {
      ready.add(stage)
      // The two lower quality levels light 4 and 16 lamps, and the game drops to them by itself on a slow machine.
      const passes = structuredClone(stage.look().passes)
      for (const level of Object.values(passes)) level.lights = 32
      stage.setLook({ passes, textureFilter: 'nearest', gridLines: 0, ditherFades: false })
    }
    const weather = game.morning ? 'morning' : place.id
    if (air !== weather) {
      air = weather
      stage.setLook({ atmosphere: air })
      const { colour, strength, from } = game.morning ? sunrise : place.sun
      const [x, y, z] = from
      shown.controls?.update({ sun: { sunKey: 'night', direction3D: { x, y, z }, colour, strength, shadowRadius: 13 } })
    }
    turnView(game.yaw)
    const { middle } = place
    const lead = middle
      ? { x: (middle.x - game.x) * 0.72, z: (middle.z - game.z) * 0.72 }
      : still
        ? { x: 0, z: 0 }
        : game.behind
    const eye = { x: game.x + lead.x, z: game.z + lead.z, oti: seen(-lead.x, -lead.z) }
    const { canvas } = stage
    // The look shows more above and below on a tall screen, so there the camera comes closer.
    const shape = canvas.width / canvas.height
    const away = far * clamp(0.3 + shape * 0.56, 0.6, 1)
    const target = { x: game.place * spread + eye.x, y: 0.9 + game.high * 0.6, z: eye.z }
    const lens = { x: eye.x + Math.cos(pitch) * away * view.sin, z: eye.z + Math.cos(pitch) * away * view.cos }
    Object.assign(shown.world.eye, { place: game.place, x: eye.x, z: eye.z, oti: { x: game.x, z: game.z }, lens })
    camera(renderer, {
      position3D: {
        x: target.x + Math.cos(pitch) * away * view.sin,
        y: target.y + Math.sin(pitch) * away,
        z: target.z + Math.cos(pitch) * away * view.cos,
      },
      target3D: target,
      fieldOfView: 36,
      near: 1,
      far: 70,
    })

    const lamps: PointLight[] = []
    /** The same lamps in the water, which light what the water shows. */
    const below: PointLight[] = []
    for (const { thing, x, z, side, front } of near(place.lamps, place, eye)) {
      const flicker = 1 + (still ? 0 : (chance(Math.floor(now / 5), Math.round(thing.x * 10), 3) - 0.5) * 0.06)
      const lamp = { ...thing, x, z, power: thing.power * flicker }
      lamps.push(light(lamp, game.place))
      if (place.side === 'bank')
        below.push(light({ ...lamp, y: waterLine * 2 - lamp.y, power: lamp.power * 0.8 }, game.place))
      const warm =
        '#' +
        thing.colour
          .map((share) =>
            Math.round((0.35 + share * 0.65) * 255)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
      const core = thing.colour[0] === 1 ? '#ffc46a' : warm
      const size = thing.reach / 6.2
      // The bright middle of the light on the ground.
      const under = tileAt(place, thing.x, thing.z)
      if (!under.water && !under.gone && place.glows !== false)
        for (const [wide, alpha] of [
          [3.2, 0.2],
          [2, 0.3],
          [1.1, 0.34],
        ] as const)
          drawSprite3D(renderer, 'glow', {
            position3D: { x: x + game.place * spread, y: under.high + 0.02 + wide * 0.002, z },
            rotation3D: flatOnGround,
            pixelsPerUnit: 32,
            scale: wide * size,
            colour: warm,
            alpha: alpha * Math.min(1, thing.power / 5),
            shading: 'unlit',
            cutout: 0,
          })
      if (place.glows === false || thing.bare) continue
      const crosses = eased(thing, thins(side, front, 0.7, 5.2, 0))
      for (const [y, share] of place.side === 'bank'
        ? ([
            [thing.y, 1],
            [waterLine * 2 - thing.y, 0.7],
          ] as const)
        : ([[thing.y, 1]] as const)) {
        glowAt(renderer, game.place, x, y, z, 2.6 * flicker * size, warm, 0.34 * share * crosses)
        glowAt(renderer, game.place, x, y, z, 0.62 * size, core, 0.9 * share * crosses)
      }
    }
    // A lamp near by lights one side of her, so her own light steps back.
    const lit = brightest(lamps, game.x + game.place * spread, game.z).share
    // It turns red while something stares.
    const watched = clamp(game.seen / 130, 0, 1)
    // Whoever the picture is about stands in a little light of their own.
    lamps.unshift(
      light(
        {
          x: game.x + view.sin * 0.7,
          y: game.high + 2,
          z: game.z + view.cos * 0.7,
          colour: [1, 0.86 - watched * 0.7, 0.7 - watched * 0.62],
          power: watched * 3 + (game.morning ? 0.3 : (place.own ?? 1.35) * (1 - lit * 0.65)),
          reach: 2.8,
        },
        game.place,
      ),
    )
    if (game.worn === 'lamp') {
      lamps.push(
        light(
          {
            x: game.x + view.sin * 0.15,
            y: game.high + 1.3,
            z: game.z + view.cos * 0.15,
            colour: [1, 0.68, 0.32],
            power: place.id === 'washing' ? 1.4 : 4.6,
            reach: 5.4,
          },
          game.place,
        ),
      )
      glowAt(renderer, game.place, game.x, game.high + 1.05, game.z, 2.6, '#ff9a48', 0.42)
    }
    const next = still ? 0 : Math.floor(now / 16) % 4
    if (next !== wave) {
      wave = next
      shown.controls?.update({ textures: { ...textures, water: waves[wave]! } })
    }

    for (const { thing: plant, x, z, far: ahead, side, front } of near(place.plants, place, eye)) {
      if (plant.picture === 'lily') {
        drawSprite3D(renderer, 'lily', {
          position3D: { x: x + game.place * spread, y: plant.high + plant.frame * 0.004, z },
          rotation3D: flatOnGround,
          frame: plant.frame,
          flipX: plant.flip,
          pixelsPerUnit: 32,
          filter: 'nearest',
          shading: 'lit',
          castsShadow: false,
        })
        continue
      }
      // What is close to us and what is far off both go dull, so that the middle is where one looks.
      const share = ahead > 0 ? clamp((ahead - 3) / 2.5, 0, 1) : clamp((-ahead - 6) / 9, 0, 1)
      const colour = mixed('#ffffff', ahead > 0 ? '#4a5570' : (place.mist ?? '#808080'), share * 0.85)
      const covers = Math.abs(side) < 0.5 && front > 0 && front < (plant.picture === 'reed' ? 1.5 : 0.9)
      // One slow wind goes over all of them.
      const gust = still ? 0 : Math.abs(((now / 150 + plant.x * 0.16 + plant.z * 0.09) % 2) - 1) * 2.99
      stand(
        renderer,
        plant.picture,
        {
          place: game.place,
          x,
          z,
          high: plant.high,
          frame: plant.frame + (plant.sways ? Math.min(2, Math.floor(gust)) * 4 : 0),
          flip: plant.flip && !plant.sways,
          casts: plant.picture === 'reed' && !covers,
          colour,
          // The nearest and the furthest go soft, as they would through a lens.
          soft: share > 0.45,
          ...(covers && { alpha: 0.4 }),
        },
        { wet: plant.picture === 'reed' && plant.high < 0 },
      )
    }

    things(renderer, game, place, eye, still ? 0 : now)
    keepsakes(renderer, game, place, eye, still ? 0 : now, lamps)
    for (const { thing: one, x, z } of near(
      game.folk.filter(({ place: at }) => at === game.place),
      place,
      eye,
    )) {
      const high = tileAt(place, one.x, one.z).high
      const spot = { place: game.place, x, z, high }
      if (one.kind === 'heron') {
        // It sleeps until somebody is close.
        const awake = Math.hypot(toward(one.x, game.x, place.wide), toward(one.z, game.z, place.wide)) < 4.5
        stand(
          renderer,
          'heron',
          {
            ...spot,
            ...facing(faceOf(toward(one.x, game.x, place.wide), toward(one.z, game.z, place.wide)), Number(awake), 2),
          },
          { wet: true, glow: awake },
        )
        continue
      }
      if (one.kind === 'moth') {
        const beat = [0, 1, 2, 3, 2, 1][Math.floor(now / 5) % 6]!
        stand(renderer, 'moth', {
          ...spot,
          x: x + (still ? 0 : Math.sin(now / 70) * 0.7),
          high: high + 1.5 + (still ? 0 : Math.sin(now / 24) * 0.12),
          ...facing(faceOf(toward(one.x, game.x, place.wide), toward(one.z, game.z, place.wide)), beat, 4),
        })
        shade(renderer, spot, 0.8, 0.5)
        continue
      }
      const pace = one.stride ? 1 + (Math.floor(one.stride / 0.12) % 6) : (now + one.home.x * 40) % 190 < 7 ? 7 : 0
      stand(renderer, one.kind, { ...spot, ...facing(one.face, pace) }, { glow: one.kind === 'lampling' })
      shade(renderer, spot, one.kind === 'other-oti' ? 0.9 : 0.6, 0.95)
      if (one.kind === 'other-oti') {
        const from = brightest(lamps, spot.place * spread + x, z)
        castFrom(renderer, one.kind, { ...spot, ...facing(one.face, pace) }, from, 0.5)
      }
      if (one.kind === 'peg')
        castFrom(
          renderer,
          'peg',
          { ...spot, ...facing(one.face, pace) },
          { x: x + place.sun.from[0], z: z + place.sun.from[2] },
          0.42,
        )
      if (one.kind !== 'lampling') continue
      lamps.push(
        light(
          {
            x: x + view.sin * 0.25,
            y: high + 0.75,
            z: z + view.cos * 0.25,
            colour: [1, 0.62, 0.26],
            power: 1.5,
            reach: 2.6,
          },
          game.place,
        ),
      )
      glowAt(renderer, game.place, x, high + 0.72, z, 1.1, '#ff9a48', 0.26)
    }

    const fixed = lamps.slice(1)
    const own = (x: number, z: number, picture: string, spot: Parameters<typeof castFrom>[2]) => {
      // By day the sun lays it down, and it is long.
      const { from: sun, strength } = game.morning ? sunrise : place.sun
      if (strength > 1.2) return castFrom(renderer, picture, spot, { x: x + sun[0], z: z + sun[2] }, 0.42)
      const from = brightest(fixed, x + game.place * spread, z)
      if (from.share > 0.05)
        castFrom(
          renderer,
          picture,
          spot,
          { x: from.x - game.place * spread, z: from.z },
          Math.min(0.62, from.share * 0.95),
        )
    }
    const step = game.stride ? 1 + (Math.floor(game.stride / 0.2) % 6) : now % 210 < 7 ? 7 : 0
    const wet = [-1, 0, 1].some((dz) => [-1, 0, 1].some((dx) => tileAt(place, game.x + dx, game.z + dz).water))
    stand(
      renderer,
      'oti-' + game.worn,
      {
        place: game.place,
        x: game.x,
        z: game.z,
        high: game.high,
        casts: place.sun.strength <= 1.2,
        ...facing(game.face, step),
        colour: mixed(
          place.id === 'washing' || game.morning ? '#ffffff' : game.worn === 'sheet' ? '#b6a6bc' : '#d6d6de',
          '#94908f',
          clamp(brightest(fixed, game.x + game.place * spread, game.z).share * 1.5, 0, 1),
        ),
      },
      { wet, glow: game.worn === 'lamp' },
    )
    if (!game.wading) shade(renderer, { place: game.place, x: game.x, z: game.z, high: game.high }, 0.85, 0.95)
    if (!game.wading)
      own(game.x, game.z, 'oti-' + game.worn, {
        place: game.place,
        x: game.x,
        z: game.z,
        high: game.high,
        ...facing(game.face, step),
      })
    for (const { x, z, at } of game.rings) {
      const age = (now - at) / 60
      drawSprite3D(renderer, 'ring', {
        position3D: {
          x: game.place * spread + eye.x + toward(eye.x, x, place.wide),
          y: waterLine + 0.012,
          z: eye.z + toward(eye.z, z, place.wide),
        },
        rotation3D: flatOnGround,
        frame: Math.min(4, Math.floor(age * 5)),
        pixelsPerUnit: 32,
        filter: 'nearest',
        shading: 'unlit',
        cutout: 0,
        alpha: 0.8 - age * 0.6,
      })
    }
    // The look has room for 32.
    shown.controls?.update({ pointLights: [...lamps, ...below].slice(0, 32) })
    if (place.clouds) clouds(renderer, game.place, place, eye, still ? 0 : now)
    if (place.air) drift(renderer, game.place, place, eye, still ? 0 : now)
    if (place.mist) mist(renderer, game.place, place, eye, still ? 0 : now)
  }
}

const part = (colour: string, at: number) => parseInt(colour.slice(at, at + 2), 16)
/** A colour part of the way to another. */
function mixed(from: string, to: string, share: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((at) =>
        Math.round(part(from, at) + (part(to, at) - part(from, at)) * share)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
/** The lamp that lights a spot most, and how much. */
function brightest(lamps: readonly PointLight[], x: number, z: number) {
  let best = { x, z: z - 1, share: 0 }
  for (const { position3D, range } of lamps) {
    if (position3D.y < 1) continue
    const [dx, dz] = [position3D.x - x, position3D.z - z]
    const share = 1 - Math.sqrt(dx * dx + dz * dz) / range
    if (share > best.share) best = { x: position3D.x, z: position3D.z, share }
  }
  return best
}

const textures: Record<string, never> = {}
export const useTextures = (every: object) => Object.assign(textures, every)

function glowAt(
  renderer: Renderer,
  place: number,
  x: number,
  y: number,
  z: number,
  scale: number,
  colour: string,
  alpha: number,
) {
  drawSprite3D(renderer, 'glow', {
    position3D: { x: x + place * spread + view.sin * 0.2, y, z: z + view.cos * 0.2 },
    billboard: 'camera',
    pixelsPerUnit: 32,
    scale,
    colour,
    alpha,
    shading: 'unlit',
    cutout: 0,
  })
}
/** The five things, where they wait and where they end up. */
function keepsakes(
  renderer: Renderer,
  game: PlayView['game'],
  place: Place,
  eye: Eye,
  now: number,
  lamps: PointLight[],
) {
  for (const { thing: spot, x, z } of near(place.spots, place, eye)) {
    const ground = tileAt(place, spot.x, spot.z).high
    if (spot.does === 'bowl')
      for (const [index, keep] of game.given.entries()) {
        const turn = (index / 5) * Math.PI * 2 + now / 260
        stand(renderer, 'keep', {
          place: game.place,
          x: x + Math.cos(turn) * 0.42,
          z: z - 1 + Math.sin(turn) * 0.3,
          high: ground + 1 + Math.sin(now / 40 + index) * 0.05,
          frame: all.indexOf(keep),
        })
      }
    if (spot.does !== 'find' || game.found.includes(spot.keep)) continue
    const high = ground + 0.42 + Math.sin(now / 34) * 0.07
    shade(renderer, { place: game.place, x, z, high: ground }, 0.5, 0.6)
    glowAt(renderer, game.place, x, high + 0.3, z - 0.3, 2 + Math.sin(now / 34) * 0.12, '#ffe6a8', 0.42)
    stand(
      renderer,
      'keep',
      { place: game.place, x, z, high, frame: all.indexOf(spot.keep), casts: false },
      { wet: place.side === 'bank' },
    )
    lamps.push(light({ x, y: high + 0.8, z: z + 0.5, colour: [1, 0.86, 0.55], power: 2.4, reach: 3 }, game.place))
  }
}
/** What hangs and grows on the solid things. */
function things(renderer: Renderer, game: PlayView['game'], place: Place, eye: Eye, now: number) {
  for (const { thing, x, z, far: ahead, side, front } of near(place.props, place, eye)) {
    if (thing.kind === 'sheet') {
      const gust = Math.abs(((now / 95 + thing.x * 0.13 + thing.z * 0.21) % 2) - 1) * 2.99
      const alpha = eased(thing, thins(side, front, 1.2, 2.8, 0.16))
      stand(renderer, 'washing', {
        place: game.place,
        x,
        z,
        high: 0.36,
        frame: Number(thing.style) + Math.min(2, Math.floor(gust)) * 5,
        upright: true,
        casts: alpha > 0.5,
        soft: ahead < -7,
        colour: mixed('#ffffff', place.mist ?? '#ffffff', clamp((-ahead - 5) / 14, 0, 0.6)),
        alpha,
      })
    }
    if (thing.kind !== 'tree') continue
    const [turn, size] = [((thing.turn ?? 0) * Math.PI) / 180, thing.size ?? 1]
    for (const [index, branch] of branches.entries()) {
      const spot = {
        place: game.place,
        x: x + (branch.x * Math.cos(turn) + branch.z * Math.sin(turn)) * size,
        z: z + (branch.z * Math.cos(turn) - branch.x * Math.sin(turn)) * size,
        high: branch.y * size,
      }
      const alpha = eased(thing, thins(side, front, 2.3, 5, 0.08))
      if (index % 2 === Number(thing.style)) {
        const { side: lx, front: lz } = seen(toward(spot.x, game.x, place.wide), toward(spot.z, game.z, place.wide))
        // The fruit looks at Oti: frame 0 straight out, and one frame for each of eight ways.
        const way = Math.round(Math.atan2(lz, lx) / (Math.PI / 4))
        const under = Math.abs(lx) < 0.9 && lz > 0 && lz < 4
        const blink = (now + index * 57 + Math.round(thing.x * 31)) % 260 < 8
        const swing = Math.sin(now / 50 + index + thing.x) * 0.03
        if (!blink)
          stand(renderer, 'fruit', {
            ...spot,
            scale: 1.6,
            x: spot.x + swing,
            high: spot.high - 0.95,
            frame: under ? 0 : 1 + ((way + 8) % 8),
            casts: alpha > 0.5,
            alpha,
          })
      }
      stand(renderer, 'leaves', {
        ...spot,
        high: spot.high - 0.2,
        frame: index % 3,
        scale: size,
        casts: alpha > 0.5,
        alpha,
      })
    }
  }
}
/** Banks of mist that slide over the ground, thicker the further away. */
function mist(renderer: Renderer, index: number, place: Place, eye: Eye, now: number) {
  const banks = Array.from({ length: 26 }, (_, one) => ({
    one,
    x: wrap(chance(one, 1, 95) * place.wide + now * 0.0022 * (0.6 + chance(one, 4, 95)), place.wide),
    z: chance(one, 2, 95) * place.wide,
  }))
  for (const { thing, x, z, far: back } of near(banks, place, eye)) {
    const thick = clamp((-back - 3) / 9, 0, 1) * 0.34
    if (thick < 0.02) continue
    drawSprite3D(renderer, 'mist', {
      position3D: { x: index * spread + x, y: 0.7, z },
      frame: thing.one % 2,
      billboard: 'camera',
      pixelsPerUnit: 32,
      scale: 2 + chance(thing.one, 3, 95) * 1.2,
      colour: place.mist!,
      alpha: thick,
      shading: 'unlit',
      cutout: 0,
    })
  }
}
/** Shadows of clouds, which slide over the open ground and leave gold between them. */
function clouds(renderer: Renderer, index: number, place: Place, eye: Eye, now: number) {
  const banks = Array.from({ length: 9 }, (_, one) => ({
    one,
    x: wrap((one % 3) * 14.7 + chance(one, 1, 97) * 7 + now * 0.006, place.wide),
    z: wrap(Math.floor(one / 3) * 14.7 + chance(one, 2, 97) * 7 + now * 0.002, place.wide),
  }))
  for (const { thing, x, z } of near(banks, place, eye, 9))
    drawSprite3D(renderer, 'shade', {
      position3D: { x: index * spread + x, y: 0.012 + thing.one * 0.0006, z },
      rotation3D: flatOnGround,
      pixelsPerUnit: 32,
      scale: 7 + chance(thing.one, 3, 97) * 4,
      filter: 'linear',
      colour: '#8a5a9c',
      shading: 'unlit',
      cutout: 0,
      alpha: 0.5,
    })
}
/** Small lights that drift, each round its own spot. */
function drift(renderer: Renderer, index: number, place: Place, eye: Eye, now: number) {
  const lights = Array.from({ length: place.air!.count }, (_, one) => ({
    one,
    x: chance(one, 1, 90) * place.wide,
    z: chance(one, 2, 90) * place.wide,
  }))
  for (const { thing, x, z } of near(lights, place, eye)) {
    const time = now / 60 + thing.one * 3
    if (wrap(time * 0.4 + thing.one * 0.37, 1) > 0.72) continue
    drawSprite3D(renderer, 'mote', {
      position3D: {
        x: index * spread + x + Math.sin(time * 0.5) * 0.7,
        y: 0.8 + chance(thing.one, 3, 90) * 1.4 + Math.sin(time * 0.8) * 0.25,
        z: z + Math.cos(time * 0.37) * 0.6,
      },
      frame: wrap(time * 0.4 + thing.one * 0.37, 1) > 0.3 ? 1 : 0,
      billboard: 'camera',
      pixelsPerUnit: 32,
      filter: 'nearest',
      shading: 'unlit',
      colour: place.air!.colour,
    })
  }
}
