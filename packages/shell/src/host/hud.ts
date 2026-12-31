import { simulationOf, type Feedback, inReach, takeFacing, takeMarkers } from '@automataframework/core'
import type { ReadableAtom } from 'nanostores'
import type { Hud } from '../formats/screen-schemas.ts'
import { showClocks } from '../frames/hud/show.ts'
import type { Host, View } from './host.ts'

export function followHud(
  host: Host,
  game: {
    hud: ReadableAtom<Hud | undefined>
    hudValues: ReadableAtom<string[]>
    view: ReadableAtom<View>
  },
) {
  const { events, drawnTick, settings, hints, hudShares } = host
  let advance = showClocks(host.ui.hudItems)
  let last = -1
  let place: string | undefined
  const lines: Extract<Feedback, { type: 'hud' }>[] = []
  function reset() {
    advance = showClocks(host.ui.hudItems)
    last = -1
    host.parts.facing.set(undefined)
    host.parts.playerPosition.set(undefined)
    host.parts.markers.set([])
    place = undefined
    lines.length = 0
  }
  function draw() {
    const kind = game.view.get().kind
    if (kind !== 'play' && kind !== 'replay') return
    const tick = drawnTick.get()
    if (tick < last) reset()
    if (tick !== last) {
      const simulation = simulationOf(hints.own)
      host.parts.facing.set(takeFacing(hints.own))
      const markers = takeMarkers(simulation)
      if (markers.length || host.parts.markers.get().length) host.parts.markers.set(markers)
      const player = markers.find((marker) => marker.kind === 'player')
      const position = player?.position3D ?? player?.position2D
      const next = JSON.stringify(position)
      if (place && next && next !== place) lines.push({ type: 'hud', name: 'move' })
      if (next !== place) host.parts.playerPosition.set(position)
      place = next
      if (simulation && inReach(simulation)) lines.push({ type: 'hud', name: 'reach', held: true })
    }
    last = tick
    const { hudMode, motion } = settings.get()
    const shares = advance(game.hud.get()?.items ?? [], game.hudValues.get(), lines, tick, hudMode, motion)
    lines.length = 0
    if (shares.some((value, index) => hudShares.get()[index] !== value) || shares.length !== hudShares.get().length)
      hudShares.set(shares)
  }
  events.on('feedback', (items) => {
    for (const item of items) if (item.type === 'hud') lines.push(item)
  })
  host.round.listen(reset)
  game.hud.listen(reset)
  game.view.listen((view, previous) => {
    if (view.kind === 'replay' || previous?.kind === 'replay') reset()
    draw()
  })
  settings.listen(draw)
  let keptPlace: string | undefined
  host.film.shown?.holds({
    refresh() {
      if (last !== drawnTick.get() || lines.length) draw()
    },
    keep() {
      keptPlace = place
      const windows = advance.windows(drawnTick.get())
      reset()
      return windows
    },
    restore(windows) {
      reset()
      last = drawnTick.get()
      place = keptPlace
      keptPlace = undefined
      hudShares.set(advance.restore(windows, last, game.hudValues.get(), settings.get().motion))
    },
  })
}
