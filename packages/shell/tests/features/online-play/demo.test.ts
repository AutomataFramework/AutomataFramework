import { takeCheckpoint, takeSlowMotion, simulationOf } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { checkpoint, createSimulationHost, slowMotion } from '@automataframework/core'
import { hostSameBrowser } from '@automataframework/rooms/same-browser'
import { createOnlinePlay } from '../../../src/online/play.ts'
import { openRoomPort } from '../../../src/online/port.ts'
import { game } from './game.ts'

test('two demo ports run at normal speed under a menu and discard saves and slow motion', async () => {
  const channel = crypto.randomUUID()
  const stop = hostSameBrowser(channel)
  let time = 0
  function player() {
    const made = Promise.withResolvers<void>()
    const started = Promise.withResolvers<void>()
    const own = createSimulationHost()
    const play = createOnlinePlay(
      {
        ...game,
        update(state, inputs, simulation) {
          checkpoint(simulation)
          slowMotion(simulation, 0.1)
          time += 0.25
          return game.update(state, inputs, simulation)
        },
      },
      {
        context: own,
        least: 2,
        most: 2,
        now: () => time,
        event: () => {},
        open(listener, notice) {
          return openRoomPort(
            { sameBrowser: true, channel },
            {
              closed: listener.closed,
              receive(message) {
                listener.receive(message)
                if (message.type === 'room') made.resolve()
                if (message.type === 'start') started.resolve()
              },
            },
            notice,
          )
        },
      },
    )
    return { own, play, made: made.promise, started: started.promise }
  }
  const a = player()
  const b = player()
  try {
    a.play.make()
    await a.made
    b.play.join(a.play.lobby!.code)
    await b.made
    a.play.ready()
    b.play.ready()
    await Promise.all([a.started, b.started])
    for (const [place, peer] of [a, b].entries()) {
      const inputs: number[] = []
      for (let tick = 0; tick < 5; tick++)
        peer.play.step((local) => {
          inputs.push(local)
          return { down: [], sticks: {} }
        })
      expect(inputs).toEqual(Array(5).fill(place))
      expect(peer.play.state?.tick).toBe(5)
      peer.play.step(() => {
        throw new Error('The menu owns the controls')
      }, true)
      expect(peer.play.state?.tick).toBe(6)
      expect(peer.play.stepMs).toBe(0.25)
      expect(takeCheckpoint(simulationOf(peer.own))).toBe(false)
      expect(takeSlowMotion(simulationOf(peer.own))).toBe(1)
    }
  } finally {
    for (const peer of [a, b]) {
      peer.play.leave()
      peer.own.destroy()
    }
    stop()
  }
}, 10_000)
