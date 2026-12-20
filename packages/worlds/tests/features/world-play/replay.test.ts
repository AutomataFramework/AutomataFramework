import { expect, test } from 'bun:test'
import {
  createContext,
  provide,
  release,
  recordPlay,
  replayPlay,
  serialize,
  restoreState,
  step,
  hashState,
} from '@automataframework/core'
import { touches3D } from '@automataframework/physics'
import { playRoom, start } from '../../fixtures/play-room/game.ts'
import json from '../../fixtures/play-room/room.json' with { type: 'json' }
import { room } from '../../fixtures/play-room/room.ts'

test('PHY-52 saves at every area entry replay identically from JSON and code', () => {
  const own = createContext()
  try {
    provide(own, () => {
      const { game } = playRoom()
      const recording = recordPlay(game, start)
      const frames = Array.from({ length: 180 }, (_, tick) => [{ down: [tick < 138 ? 'right' : 'left'], sticks: {} }])
      frames.unshift(
        ...Array.from({ length: 120 }, (_, tick) => [
          { down: tick === 0 ? ['appear'] : tick === 8 ? ['jump'] : [], sticks: {} },
        ]),
      )
      const areas = room.objects.filter((item) => item.region).map((item) => item.id)
      for (const id of ['light', 'lighter', 'spikes', 'roof', 'escape', 'second', 'pit']) {
        frames.push([{ down: [id], sticks: {} }], [{ down: [], sticks: {} }])
      }
      const saves: string[] = []
      const entries: string[] = []
      for (const inputs of frames) {
        const state = recording.push(inputs)
        for (const touch of touches3D())
          if (touch.phase === 'enter') {
            entries.push(touch.area)
            saves.push(JSON.stringify(serialize(state)))
          }
      }
      expect([...new Set(entries)].toSorted()).toEqual(areas.toSorted())
      const play = recording.finish()
      for (const source of [json, room]) {
        const replay = playRoom(source).game
        expect(replayPlay(replay, play).same).toBe(true)
        for (const saved of saves) {
          const loaded = restoreState<ReturnType<typeof game.init>>(JSON.parse(saved))
          if (!loaded.ok) throw Error(loaded.missing)
          let state = loaded.state
          for (const input of frames.slice(state.tick)) state = step(replay, state, input)
          expect(hashState(state)).toBe(play.end.hash)
        }
      }
    })
  } finally {
    release(own)
  }
})
