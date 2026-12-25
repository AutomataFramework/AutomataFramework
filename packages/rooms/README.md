# Rooms

Friends share a four-character code to play together. **Everyone with the code trusts the other players.**
The relay checks message shape, rate, size and tick bounds. It never runs the game and cannot tell whether
an input or a Memento is true. The lowest connected place with a running game supplies the recovery frame.
The relay keeps rooms in memory, writes no game data and logs no addresses.

When a touch player needs to turn their device, the shell sends an empty input with `turned: true`.
The game sees that player as away for those ticks. Their connection stays open, so their next ordinary
input brings them back. Only the relay can mark a connection lost.

A recovery frame can carry the controls the game saw (`seen`) and the buttons waiting for release (`masked`). The relay applies the same player and button limits as for recorded inputs.

## Wait for a load

Send `protocol: 2` with `make` and `join`, including a return by token. Omission selects protocol 1.
A room keeps its creator's number. Unknown versions and mixed rooms get `onlineWrongVersion`.
Protocol 1 rooms continue without a load barrier.

After confirming input for the previous tick, send `{ type: 'hold', reason: 'load', tick }`. The room
adds the player's place and forwards the hold. Each present player sends `{ type: 'ready-at-tick', tick }`
when ready. Wait for `{ type: 'resume', tick }` before continuing. An open hold gives readers 60 seconds
and keeps ready players connected. A disconnected player still has the usual reconnect grace period.

## Play locally

From the repository root with Node 24, run `node packages/rooms/src/serve.ts`. The server listens on
`127.0.0.1:2567`. A GET to `/health` answers `ok`. For a local test, call
`await startRoomServer({ port: 0 })` from `@automataframework/rooms` and use the returned `port`.
Call `await server.close()` when done. Tests can supply a millisecond clock as `now` and delay outbound
messages with `delayMs`. The default host is loopback.

## Connect a game

Keep all mutable data your game rules read in game state. Rollback restores that state, but it cannot
restore variables outside it.

Use the Colyseus SDK's `joinOrCreate('rooms')`. Send and receive on the `message` channel. Import
`clientMessage`, `serverMessage` and the `RoomPort` type from `@automataframework/rooms/protocol`.
Parse each incoming value with `serverMessage.safeParse` and treat a failed parse as a lost connection.

1. Send `{ type: 'make', least: 2, most: 4 }` or `{ type: 'join', code }`. A `room` reply gives
   your zero-based place, a private return token, all occupied places and the countdown. A `refused`
   reply gives the reason. Send `ready` to toggle readiness. Count zero means no countdown.
2. On `start`, use `seed`, `here` and `most` to start the local game. Send `inputs` without a place.
   The relay stamps the sender's place and forwards the batch to everyone else. Send confirmed hashes
   with their ticks. On `capture`, reply with `{ type: 'memento', memento }` at the confirmed tick.
3. Apply `idle`, `gone` and `back` at their stated ticks. A dropped player can open a new connection
   and send `{ type: 'join', code, token }` during the one-minute hold. On `resync`, restore the Memento
   and apply the supplied inputs and presence changes in order. Send `leave` to give up a place immediately.
   After `ended`, the connected players can ready up again.

## Same-browser demo

Import `hostSameBrowser` and `sameBrowser` from `@automataframework/rooms/same-browser`.
Call `const stop = hostSameBrowser()` once in a host tab. Keep it open. Each player on the same origin
calls `sameBrowser({ receive, closed })` for a port with `send` and `close`. Call `stop()` to end the demo.
BroadcastChannel is shared with other tabs on that origin. Both transports use the same rules from
`@automataframework/rooms/logic`, which takes a clock and a source of unsigned 32-bit random integers.

A device card can mark a connected player's input with `turned: true`. The room keeps the connection open
while the round runs with that player away.

## Share a project log

Create one log per project. Keep the same log and client factory for every participant.

```ts
import { authoritativeLog, memoryBlobStore, memoryLogStorage, syncClients } from '@automataframework/rooms/sync'

const storage = memoryLogStorage()
const blobs = memoryBlobStore()
const log = authoritativeLog(storage, blobs, new Map())
const connect = syncClients(log, blobs)
const port = connect({ id: 'one', name: 'Editor' })
const snapshot = await port.open('game')
port.disconnect()
await port.open('game', snapshot.revision)
await port.close()
```

Pass the project's content kinds in place of the empty map. For a Durable Object, use
`durableLogStorage(state.storage)` and `r2BlobStore(bucket)`. Supply a fourth argument to
`authoritativeLog` for timestamps, such as `() => new Date().toISOString()`. The default uses revision numbers.

Call `storage.compact()` to discard old history while retaining the files and every transaction ID.
A client behind that snapshot receives `since: 'tooOld'`. During a disconnect, submit promises wait
in memory. Reopening rebases them in order and returns conflicts to the caller through those promises.
Closing rejects unsent work. Presence lasts only for the connection. The example runs in process.
The host supplies network transport and authentication.
