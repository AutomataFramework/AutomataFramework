import {
  simulationOf,
  type Game,
  type PrepareLoad,
  type SimulationHost,
  type Play,
  type Inputs,
  type RollbackEffects,
  type Simulation,
  playSound,
  playMusic,
  stopMusic,
  playBackground,
  stopBackground,
  cue,
  notice,
  popup,
  buzz,
  feedback,
} from '@automataframework/core'
import { atom } from 'nanostores'
import type { Local } from '../local-input/local.ts'
import type { Parts } from '../parts/parts.ts'
import { createOnlinePlay } from '../online/play.ts'
import { type Address, type Transports, openTransport } from '../online/transport.ts'

export type RoomSession<GameState = unknown> = ReturnType<typeof roomSession<GameState>>

// Requeue only fresh effects, after the rollback session has drained every simulated tick.
export function emit(simulation: Simulation, { sounds, cues, popups, buzzes, feedback: items }: RollbackEffects) {
  for (const ask of sounds) {
    if (!('track' in ask)) playSound(simulation, ask.id, ask.options)
    else if (ask.track === 'music') {
      if (ask.id) playMusic(simulation, ask.id, ask.options)
      else stopMusic(simulation)
    } else if (ask.id) playBackground(simulation, ask.id, ask.options)
    else stopBackground(simulation)
  }
  for (const { words, sound, side } of cues)
    cue(simulation, words, { ...(sound ? { sound } : {}), ...(side ? { side } : {}) })
  for (const item of popups) {
    if (item.count !== undefined) notice(simulation, item.word, item)
    else popup(simulation, item.word, item)
  }
  for (const item of items) feedback(simulation, item)
  for (const ms of buzzes) buzz(simulation, ms)
}

const now = () => performance.now()
export function roomSession<GameState>(
  game: Game<GameState>,
  context: SimulationHost,
  id: string,
  local: Local,
  parts: Parts,
  address: Address,
  turning: { get(): boolean },
  prepareLoad?: PrepareLoad,
) {
  const loaders = (globalThis as { __automataRooms?: Transports })['__automataRooms'] ?? {}
  const fresh: RollbackEffects[] = []
  let requested = 0
  let recording: Play | undefined
  const hashes: Play['end'][] = []
  const { network } = parts
  let diagnostic = ''
  let leftUntil = 0
  let splitUntil = 0
  let togetherUntil = 0
  function showingDeparture() {
    return play.dialog === 'onlineTooFew' && now() < leftUntil
  }
  function dismiss(place?: number) {
    for (const item of parts.popups.get())
      if (item.word.startsWith('online') && (place === undefined || place === item.inputs?.['place']))
        parts.close(item.id)
  }
  const play = createOnlinePlay(game, {
    context,
    prepareLoad,
    address,
    about: { game: id, build: '' },
    least: local.least,
    most: local.most,
    now,
    effects: (effects) => fresh.push(effects),
    confirmedHash(end) {
      if (requested === end.tick) recording = play.play()
      hashes.push(end)
      if (hashes.length > 30) hashes.shift()
    },
    split(tick, pair) {
      diagnostic = 'Split at tick ' + tick + ' ' + (pair ?? []).join(' / ')
      console.warn(diagnostic)
      splitUntil = now() + 1000
      network.set({ id: 0, word: 'onlineSplit', busy: true })
    },
    event(word, place) {
      if (word === 'onlineTogether') togetherUntil = Math.max(splitUntil, now()) + 5000
      else {
        dismiss(place)
        if (word === 'onlineLeft') leftUntil = now() + 1500
        parts.say(word, undefined, { place })
      }
    },
    open: (listener, report) => openTransport(loaders, address, listener, report),
  })
  const room = atom<typeof play.lobby>()
  function update() {
    const next = play.lobby
    if (room.get()?.places !== next?.places || room.get()?.count !== next?.count) room.set(next)
    const current = network.get()
    if (!play.state) {
      splitUntil = togetherUntil = 0
      if (current) network.set(undefined)
      // The relay can free the last missing place and end the match in the same frame.
      if (showingDeparture()) return
      if (leftUntil || parts.popups.get().some((one) => one.word.startsWith('online'))) dismiss()
      leftUntil = 0
      return
    }
    if (now() < splitUntil) return
    const word = play.status ?? (now() < togetherUntil ? 'onlineTogether' : undefined)
    if (!word || (!current && word === 'onlineTogether')) {
      if (current) network.set(undefined)
      return
    }
    const place = word === 'onlineWaitingFor' ? play.waitingFor : undefined
    if (current?.word !== word || current.inputs?.['place'] !== place)
      network.set({
        word,
        id: 0,
        busy: word !== 'onlineTogether',
        ...(place === undefined ? {} : { inputs: { place } }),
      })
  }
  return {
    play,
    room,
    update,
    showingDeparture,
    get diagnostic() {
      return diagnostic
    },
    step(read: () => Inputs, menu: boolean) {
      const tick = play.state?.tick
      const away = turning.get()
      play.step((place) => {
        if (away) return { down: [], sticks: {}, turned: true }
        const inputs = read()
        return inputs[place] ?? inputs[0] ?? { down: [], sticks: {} }
      }, menu && !away)
      return tick !== undefined && !!play.state && play.state.tick > tick
    },
    // A frame can step several times. Requeue only after its last rollback drain.
    present() {
      const simulation = simulationOf(context)
      if (simulation) for (const effects of fresh.splice(0)) emit(simulation, effects)
    },
    inspect: {
      recordAt(tick: number) {
        requested = tick
        recording = undefined
      },
      recording: () => recording,
      hashes: () => hashes.slice(),
      play: play.play,
      rollbacks: () => play.rollbacks,
      nudge() {
        if (play.state) play.state.seed++
      },
    },
  }
}
