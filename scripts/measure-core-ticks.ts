import { hashState, newState, provide, release, step, type Inputs } from '@automataframework/core'
import { loadYard } from '../packages/sample-3d/tests/fixtures/figure.ts'

const { own, game } = await loadYard((path) => Bun.file('packages/sample-3d/public/' + path).bytes())
const moving: Inputs = [{ down: [], sticks: { move: [0, -1] } }]
const idle: Inputs = [{ down: [], sticks: {} }]
const ticks = 600

// Run the same input trace before timing it. Hashing every tick inside the timed loop would measure serialization.
function play(record: boolean) {
  let state = newState(game, { players: 1, seed: 17 })
  const hashes: string[] = []
  const start = performance.now()
  for (let tick = 0; tick < ticks; tick++) {
    state = step(game, state, tick < 18 ? moving : idle)
    if (record) hashes.push(hashState(state))
  }
  const elapsed = performance.now() - start
  if (state.tick !== ticks) throw Error('Stopped on tick ' + state.tick)
  return { elapsed, hash: hashState(state), hashes }
}
try {
  const reference = provide(own, () => play(true))
  const trace = new Bun.CryptoHasher('sha256').update(reference.hashes.join('')).digest('hex')
  function measure() {
    const measured = provide(own, () => play(false))
    if (measured.hash !== reference.hash) throw Error('The timed run diverged from the recorded run.')
    return measured.elapsed
  }
  measure()
  function report() {
    const milliseconds = Array.from({ length: 3 }, measure).reduce((total, elapsed) => total + elapsed, 0)
    console.log(JSON.stringify({ ticks: ticks * 3, hash: reference.hash, trace, milliseconds }))
  }
  if (process.argv.includes('--interactive')) {
    console.log('ready')
    for await (const line of console) if (line === 'run') report()
  } else report()
} finally {
  release(own)
}
