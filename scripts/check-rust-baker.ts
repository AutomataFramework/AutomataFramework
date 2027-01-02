import { streams } from '../packages/rust-baker/tests/streams.ts'
import { measure } from '../packages/rust-baker/tests/measure.ts'

await streams()
await measure(5)
