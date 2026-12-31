import { contentSet, serialize, type Inputs, type SimulationHost, type State } from '@automataframework/core'
import { deliverFile } from '../platform/delivery.ts'
import { touchFirst } from '../startup/tags.ts'
import type { ReadableAtom } from 'nanostores'
import type { View } from '../host/host.ts'
import type { Events } from '../events/bus.ts'
import type { PauseHolders } from '../events/holders.ts'
import { appendInput, compact, encodeState, type Attempt, type Checkpoint, type PlaytestPack } from './pack.ts'
import { mountSave } from './overlay.ts'

export function recorder(data: PlaytestPack, hash: () => string, now: () => number, read: () => State<unknown>) {
  let current: Attempt | undefined
  let previous: { attempt: Attempt; time: number } | undefined
  let checkpoint: Checkpoint | undefined
  let runBytes = 0
  let lastEdge = 0
  let edgeTick = 0
  let pause: Attempt['signals']['confusionPauses'][number] | undefined
  function reset(tick: number) {
    pause = undefined
    lastEdge = now()
    edgeTick = tick
  }
  function checkQuit() {
    if (previous && now() - previous.time > 30000) previous.attempt.signals.quit = true
  }
  const tap = {
    begin(state: State<unknown>) {
      const saved = serialize(state)
      const attempt: Attempt = {
        seed: state.seed,
        players: state.places ?? state.players.length,
        from: saved.tick ? 'state' : 'start',
        runs: [],
        end: { tick: saved.tick, hash: '', outcome: null },
        signals: { restartMilliseconds: null, quit: false, confusionPauses: [] },
      }
      if (saved.tick) void encodeState(attempt, saved)
      checkpoint = undefined
      runBytes = 0
      data.attempts.push(attempt)
      current = attempt
      reset(saved.tick)
    },
    step(inputs: Inputs, tick: number) {
      if (!current?.runs || current.end.outcome) return
      if (previous) {
        checkQuit()
        previous.attempt.signals.restartMilliseconds = Math.round(now() - previous.time)
        previous = undefined
      }
      current.end.tick = tick + 1
      const elapsed = now() - lastEdge
      if (elapsed > 5000) {
        if (!pause) {
          pause = { tick: edgeTick, seconds: 0 }
          current.signals.confusionPauses.push(pause)
        }
        pause.seconds = Math.round(elapsed) / 1000
      }
      if (!appendInput(data.actions, current.runs, inputs)) return
      reset(tick)
      runBytes += JSON.stringify(current.runs.at(-1)).length + 1
      if (runBytes >= 4096) {
        checkpoint = { index: current.runs.length - 1 }
        void encodeState(checkpoint, serialize(read()))
        runBytes = 0
      }
    },
    ended(outcome: 'win' | 'lose') {
      if (!current || current.end.outcome) return
      current.end.outcome = outcome
      current.end.hash = hash()
      previous = { attempt: current, time: now() }
    },
  }
  return {
    tap,
    resume: () => reset(current?.end.tick ?? 0),
    suspend() {
      if (current && !current.end.outcome) current.end.hash = hash()
    },
    quit() {
      if (current) current.signals.quit = true
    },
    pack() {
      checkQuit()
      if (current && !current.end.outcome) current.end.hash = hash()
      return compact(data, checkpoint)
    },
  }
}

type RecorderHost = {
  setup: { own: SimulationHost; api: { hash(): string }; events: Events }
  manifest: { id: string }
  navigator: { view: ReadableAtom<View>; notice: { set(message: string): void } }
  box: HTMLElement
  words: { word(key: 'save'): string }
  holders: PauseHolders
  session: { state(): State<unknown> }
  screenFlow: { place(): { screen?: string | undefined } }
}

export function record(play: RecorderHost) {
  const {
    setup: { own, api },
    manifest,
    navigator,
    box,
    words,
    holders,
  } = play
  const data: PlaytestPack = {
    format: 1,
    kind: 'playtestPack',
    game: manifest.id,
    build: contentSet(own).hash,
    size: { width: box.clientWidth, height: box.clientHeight, touch: touchFirst() },
    actions: [],
    attempts: [],
  }
  const { tap, pack, quit, resume, suspend } = recorder(data, api.hash, () => performance.now(), play.session.state)
  Object.assign(api, { playtest: { pack } })
  window.addEventListener('pagehide', quit)
  document.addEventListener('visibilitychange', () => (document.hidden ? quit() : resume()))
  holders.held.listen(resume)
  navigator.view.listen((view) => (view.kind === 'play' ? resume() : suspend()))
  let endScreen: string | undefined
  for (const event of ['win', 'lose'] as const)
    play.setup.events.on(event, () => (endScreen = play.screenFlow.place().screen))
  const download = deliverFile()
  mountSave(
    box,
    navigator.view,
    () => endScreen,
    () => words.word('save'),
    () => {
      let snapshot: PlaytestPack
      try {
        snapshot = pack()
      } catch (error) {
        if (!(error instanceof RangeError)) throw error
        return navigator.notice.set(error.message)
      }
      const file = new Blob([JSON.stringify(snapshot)], { type: 'application/json' })
      void download(file, `${snapshot.game}-${snapshot.attempts.at(-1)!.seed}.playtest.json`)
    },
  )
  return tap
}
