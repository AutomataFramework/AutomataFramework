import { numbers } from './walk.ts'
import expected from './walk.json' with { type: 'json' }
Object.assign(globalThis, {
  compare: (data: string) => {
    const reference = expected.flat()
    const actual = numbers(Uint8Array.from(atob(data), (c) => c.charCodeAt(0))).flat()
    return actual.length === 720 && actual.every((n, i) => Object.is(n, reference[i]))
  },
})
