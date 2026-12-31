import { crc32, joinBytes, type Inputs } from '@automataframework/core'

type Run = [ticks: number, mask: number, sticks?: number[]]
export type Attempt = {
  seed: number
  players: number
  from: 'start' | 'state'
  state?: string
  runs?: Run[]
  end: { tick: number; hash: string; outcome: 'win' | 'lose' | null }
  signals: {
    restartMilliseconds: number | null
    quit: boolean
    confusionPauses: { tick: number; seconds: number }[]
  }
}

export type PlaytestPack = {
  format: 1
  kind: 'playtestPack'
  game: string
  build: string
  size: { width: number; height: number; touch: boolean }
  actions: string[]
  attempts: Attempt[]
}

// Each player after the first has a numbered prefix. Digital axes share the button mask.
// Other sticks are triples of action index and the two original coordinates.
export function appendInput(actions: string[], runs: Run[], inputs: Inputs): boolean {
  let mask = 0
  const sticks: number[] = []
  inputs.forEach(({ down, sticks: vectors }, player) => {
    const index = (id: string) => {
      const name = player ? `${player}:${id}` : id
      const found = actions.indexOf(name)
      return found < 0 ? actions.push(name) - 1 : found
    }
    const press = (id: string) => {
      const bit = index(id)
      if (bit < 53) mask += 2 ** bit
      else sticks.push(bit, 1, 0)
    }
    for (const id of down) press(id)
    for (const [id, [x, y]] of Object.entries(vectors)) {
      if (!x && !y) continue
      const diagonal = Math.abs(x) === Math.SQRT1_2 && Math.abs(y) === Math.SQRT1_2
      if (diagonal || ([-1, 0, 1].includes(x) && [-1, 0, 1].includes(y))) {
        press(`${id}:${x},${y}`)
      } else sticks.push(index(id), x, y)
    }
  })
  const last = runs.at(-1)
  if (
    last &&
    last[1] === mask &&
    (last[2]?.length ?? 0) === sticks.length &&
    sticks.every((value, index) => value === last[2]?.[index])
  ) {
    last[0]++
    return false
  }
  runs.push(sticks.length ? [1, mask, sticks] : [1, mask])
  return true
}

const base64 = (bytes: Uint8Array) => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

// pack() is synchronous. Until the browser finishes deflating, a stored gzip block
// makes even a save in the same task as a retry independently readable.
export function encodeState(attempt: Pick<Attempt, 'state'>, state: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(state))
  const blocks = [Uint8Array.of(31, 139, 8, 0, 0, 0, 0, 0, 0, 255)]
  for (let offset = 0; offset < bytes.length; offset += 65535) {
    const part = bytes.subarray(offset, offset + 65535)
    const count = part.length
    blocks.push(Uint8Array.of(Number(offset + count === bytes.length), count, count >> 8, ~count, ~count >> 8), part)
  }
  const footer = new DataView(new ArrayBuffer(8))
  footer.setUint32(0, crc32(bytes), true)
  footer.setUint32(4, bytes.length, true)
  attempt.state = base64(joinBytes([...blocks, new Uint8Array(footer.buffer)]))
  const compressed = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Response(compressed).arrayBuffer().then((buffer) => {
    if (attempt.state) attempt.state = base64(new Uint8Array(buffer))
  })
}

export type Checkpoint = { index: number; state?: string }
export function compact(pack: PlaytestPack, checkpoint?: Checkpoint): PlaytestPack {
  const result = structuredClone(pack)
  const over = (value = result) => new TextEncoder().encode(JSON.stringify(value)).length > 10240
  for (const attempt of result.attempts.slice(0, -1)) {
    if (!over()) return result
    delete attempt.runs
    delete attempt.state
  }
  // A long analog trace may exceed the limit by itself. Keep a replayable suffix
  // starting at a real tick boundary, never a list of inputs with the wrong start.
  const newest = result.attempts.at(-1)
  if (newest?.runs && checkpoint?.state && over({ ...result, attempts: [newest] })) {
    newest.from = 'state'
    newest.state = checkpoint.state
    newest.runs = newest.runs.slice(checkpoint.index)
  }
  // Even summaries alone eventually fill the budget during a long session.
  while (result.attempts.length > 1 && over()) result.attempts.shift()
  if (over()) throw RangeError('The latest replay state exceeds 10,240 bytes.')
  return result
}
