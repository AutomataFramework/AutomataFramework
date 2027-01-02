import { streams } from '../packages/rust-baker/tests/streams.ts'
import { checkAlcove, measure } from '../packages/rust-baker/tests/measure.ts'

await streams()
await measure(5)
await checkAlcove()
