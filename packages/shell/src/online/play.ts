import {
  createLoadBoundary,
  type PrepareLoad,
  type Game,
  type Playable,
  type Memento,
  type Play,
  type PlayerInput,
  type RollbackOptions,
  createRollbackSession,
  inputDelayTicks,
} from '@automataframework/core'
import { seatTokens } from './seat.ts'
import type { Address } from './transport.ts'
import type { ClientMessage, RoomListener, RoomPort, ServerMessage } from './protocol.ts'

type Room = Extract<ServerMessage, { type: 'room' }>
type Request = Extract<ClientMessage, { type: 'make' | 'join' }>
type Connection = 'onlineWaking' | 'onlineNoServer'
type Dialog = Connection | Extract<ServerMessage, { type: 'refused' | 'ended' }>['why']
type Event = 'onlineLeft' | 'onlineBack' | 'onlineLostLine' | 'onlineTogether'
type Status = 'onlineWaitingFor' | 'onlineYouLostLine' | 'onlineSplit'
type Options = Pick<RollbackOptions, 'about' | 'effects' | 'context'> & {
  address?: Address
  prepareLoad?: PrepareLoad | undefined
  most: number
  least: number
  now(): number
  open(listener: RoomListener, notice: (word: Connection) => void): RoomPort
  split?(tick: number, hashes?: string[]): void
  confirmedHash?(end: Play['end']): void
  event(word: Event, place?: number): void
}

export function createOnlinePlay<GameState>(
  game: Game<GameState>,
  options: Options,
): ReturnType<typeof online<GameState>>
export function createOnlinePlay<GameState>(
  game: Playable<GameState>,
  options: Options,
): ReturnType<typeof online<GameState>>
export function createOnlinePlay<GameState>(game: Playable<GameState>, options: Options) {
  return online(game, options)
}

function online<GameState>(game: Playable<GameState>, options: Options) {
  const { most, least, now, event, open, prepareLoad, address, ...record } = options
  const tokens = seatTokens(record.about?.game, address)
  let room: Room | undefined
  let port: RoomPort | undefined
  let session: ReturnType<typeof createRollbackSession<GameState>> | undefined
  let lastPlay: (Play & { whole: boolean }) | undefined
  let dialog: Dialog | undefined
  let status: Status | undefined
  let request: Request = { type: 'make', most, least }
  let retryAt = 0
  let delay = 1000
  let lostAt: number | undefined
  let waitingSince: number | undefined
  let waitingFor: number | undefined
  let splitTick: number | undefined
  let fallback = false
  let restoring = false
  let resumeAt = 0
  let target = 0
  let stepMs = 0
  const latest = new Map<number, number>()

  const loads = createLoadBoundary(prepareLoad, {
    hold: (tick) => port?.send({ type: 'hold', reason: 'load', tick }),
    ready: (tick) => port?.send({ type: 'ready-at-tick', tick }),
  })

  function finish() {
    loads.reset()
    if (session) {
      lastPlay = session.play()
      if (!record.context) session.context.destroy()
    }
    session = undefined
    status = splitTick = lostAt = waitingSince = waitingFor = undefined
    latest.clear()
    restoring = false
    resumeAt = target = 0
    delay = 1000
  }
  function disconnected() {
    port?.close()
    port = undefined
    if (!session) {
      dialog = 'onlineNoServer'
      room = undefined
      return
    }
    status = 'onlineYouLostLine'
    lostAt ??= now()
    retryAt = now() + delay
    delay = Math.min(delay * 2, 8000)
  }
  function send(next: Request) {
    dialog = undefined
    request = next
    restoring = next.type === 'join' && !!next.token
    port ??= open({ receive, closed: disconnected }, (word) => {
      if (!session) dialog = word
    })
    port.send({ ...next, protocol: 3 })
  }
  function returnToRoom() {
    if (room) send({ type: 'join', code: room.code, token: room.token })
  }
  function update(next: Room) {
    if (session && room) {
      for (let place = 0; place < most; place++) {
        if (place === next.place) continue
        const before = room.places.find((seat) => seat.place === place)
        const after = next.places.find((seat) => seat.place === place)
        if (before && !after) event('onlineLeft', place)
        else if (before?.connected && after && !after.connected) event('onlineLostLine', place)
        else if (!before?.connected && after?.connected) event('onlineBack', place)
      }
    }
    if (room?.token !== next.token || room.code !== next.code) tokens.save(next.code, next.token)
    room = next
    fallback = false
    if (dialog === 'onlineWaking') dialog = undefined
  }
  function together() {
    const split = status === 'onlineSplit'
    status = splitTick = undefined
    if (split) event('onlineTogether')
  }
  function receive(message: ServerMessage) {
    if (message.type === 'refused') {
      if (fallback && request.type === 'join' && message.why === 'onlineCouldNotReturn') {
        fallback = false
        tokens.save(request.code)
        room = undefined
        return send({ type: 'join', code: request.code })
      }
      dialog = session && message.why !== 'onlineWrongVersion' ? 'onlineCouldNotReturn' : message.why
      if (message.why === 'onlineWrongVersion') {
        port?.close()
        port = room = undefined
      }
      return finish()
    }
    if (message.type === 'room') return update(message)
    if (!room) return
    const { place } = room
    if (message.type === 'start') {
      lastPlay = undefined
      restoring ||= !!session || !room.places.find((seat) => seat.place === place)?.ready
      session ??= createRollbackSession(
        game,
        { players: message.most, seed: message.seed, here: message.here },
        {
          ...record,
          loads,
          place,
          send: ({ from, list, at }) => port?.send({ type: 'inputs', from, list, at }),
          hash: (end) => {
            options.confirmedHash?.(end)
            port?.send({ type: 'hash', ...end })
          },
        },
      )
      return
    }
    if (!session) return
    switch (message.type) {
      case 'hold':
        return loads.hold(message.tick, session.confirmed)
      case 'resume':
        return loads.resume(message.tick)
      case 'ended':
        dialog = message.why
        return finish()
      case 'split':
        splitTick = message.tick
        options.split?.(splitTick, message.hashes)
        status = 'onlineSplit'
        return
      case 'capture':
        port?.send({ type: 'memento', memento: session.capture() })
        if (status === 'onlineSplit') together()
        return
      case 'resync':
        try {
          session.restore(message.memento as Memento<GameState>, message.inputs)
        } catch {
          return disconnected()
        }
        latest.clear()
        const at = session.confirmed
        resumeAt = target = at
        let from = Math.max(at, inputDelayTicks)
        for (const input of message.inputs) {
          if (input.type === 'inputs') {
            latest.set(input.place, input.at)
            if (input.place === place) {
              resumeAt = input.at + 1
              from = input.from + input.list.length
            }
            target = Math.max(target, input.at + 1)
          }
          if (input.type === 'back' && input.place === place) {
            from = input.tick
            target = Math.max(target, input.tick - inputDelayTicks)
          }
        }
        from = Math.max(from, at)
        if (from < at + inputDelayTicks) {
          const list = Array.from({ length: at + inputDelayTicks - from }, () => ({ down: [], sticks: {} }))
          const idle = { type: 'inputs', from, list, at } as const
          session.receive({ ...idle, place })
          port?.send(idle)
        }
        restoring = false
        lostAt = undefined
        delay = 1000
        return together()
      default:
        if (message.type === 'inputs') latest.set(message.place, message.at)
        session.receive(message)
    }
  }
  function step(read: (place: number) => PlayerInput, menuOpen = false) {
    const started = now()
    if (!session || !room) return
    if (lostAt !== undefined) {
      if (started - lostAt >= 60_000) {
        port?.close()
        port = undefined
        dialog = 'onlineCouldNotReturn'
        finish()
      } else if (!port && started >= retryAt) returnToRoom()
      return
    }
    if (restoring || status === 'onlineSplit' || loads.waiting()) return
    const { place, places } = room
    const sample = () => (menuOpen ? { down: [], sticks: {} } : read(place))
    if (session.state.tick < resumeAt) session.catchUp(resumeAt)
    else if (session.state.tick < target) session.catchUp(target, sample)
    else session.advance(sample)
    const connected = places.filter((seat) => seat.connected)
    if (session.waiting || connected.length < least) {
      waitingSince ??= started
      if (started - waitingSince >= 500) {
        status = 'onlineWaitingFor'
        waitingFor =
          connected.length < least
            ? (places.find((seat) => !seat.connected)?.place ??
              Array.from({ length: most }, (_, index) => index).find(
                (index) => !connected.some((seat) => seat.place === index),
              ))
            : connected
                .filter((seat) => seat.place !== place)
                .toSorted((a, b) => (latest.get(a.place) ?? 0) - (latest.get(b.place) ?? 0))[0]?.place
      }
    } else {
      status = waitingSince = waitingFor = undefined
    }
    stepMs = now() - started
  }
  function leave() {
    if (room) {
      tokens.save(room.code)
      port?.send({ type: 'leave' })
    }
    port?.close()
    port = room = dialog = undefined
    fallback = false
    finish()
  }
  return {
    make() {
      fallback = false
      send({ type: 'make', most, least })
    },
    join(code: string) {
      const token = tokens.read(code)
      fallback = !!token
      send({ type: 'join', code, ...(token && { token }) })
    },
    retry() {
      if (dialog === 'onlineCouldNotReturn' && room) {
        fallback = true
        const { code, token } = room
        room = undefined
        send({ type: 'join', code, token })
      } else send(request)
    },
    ok() {
      dialog = undefined
    },
    get code() {
      return room?.code ?? (request.type === 'join' ? request.code : '')
    },
    ready: () => port?.send({ type: 'ready' }),
    leave,
    step,
    reconcile: () => session?.advance(),
    get lobby() {
      return (
        room && {
          ...room,
          most,
          least,
          ready: room.places.find((seat) => seat.place === room?.place)?.ready ?? false,
          waiting: room.places.filter((seat) => seat.connected).length < least,
        }
      )
    },
    get dialog() {
      return dialog
    },
    get status() {
      return status
    },
    get splitTick() {
      return splitTick
    },
    get waitingFor() {
      return waitingFor
    },
    get state() {
      return session?.state
    },
    get confirmed() {
      return session?.confirmed
    },
    get rollbacks() {
      return session?.rollbacks
    },
    get stepMs() {
      return stepMs
    },
    play: () => session?.play() ?? lastPlay,
  }
}
