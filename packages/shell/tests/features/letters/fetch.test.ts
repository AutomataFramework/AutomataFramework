import { expect, test } from 'bun:test'
import { type FontFile, type Pack, createFetcher } from '../../../src/features/letters/fetch.ts'

const fonts: FontFile[] = [
  {
    file: 'latin.woff2',
    family: 'Noto Sans',
    weight: '100 900',
    unicodeRange: 'U+0000-00FF',
    address: '/latin',
  },
  {
    file: 'latin-ext.woff2',
    family: 'Noto Sans',
    weight: '100 900',
    unicodeRange: 'U+0100-02BA',
    address: '/ext',
  },
  {
    file: 'ja-400.woff2',
    family: 'Noto Sans JP',
    weight: '400',
    language: 'ja',
    address: '/ja400',
  },
  {
    file: 'ja-700.woff2',
    family: 'Noto Sans JP',
    weight: '700',
    language: 'ja',
    address: '/ja700',
  },
]

/** A fetcher over stand-ins: every pack and font asked for is written down, and each answers when told to. */
function setUp(failing: string[] = []) {
  const asked: string[] = []
  const added: {
    family: string
    source: string
    weight: string | undefined
    range: string | undefined
  }[] = []
  const warned: string[] = []
  const later: (() => void)[] = []
  const settle = (name: string, value: () => unknown) =>
    new Promise<never>((done, fail) =>
      later.push(() => (failing.includes(name) ? fail(new Error(name)) : done(value() as never))),
    )
  const fetcher = createFetcher({
    fonts,
    readPack(code) {
      if (code === 'en' || code === 'es') return undefined
      asked.push(`pack ${code}`)
      return settle(`pack ${code}`, (): Pack => ({
        settings: `${code} settings`,
        hello: `${code} hi {name}`,
      }))
    },
    face(family, source, descriptors) {
      added.push({
        family,
        source,
        weight: descriptors.weight,
        range: descriptors.unicodeRange,
      })
      const address = source.slice('url('.length, -1)
      return {
        load: () => (asked.push(address), settle(address, () => undefined)),
      }
    },
    add: () => {},
    warn: (words) => warned.push(words),
  })
  const flush = async (): Promise<void> => {
    while (later.length > 0) later.shift()?.()
    await new Promise((done) => setTimeout(done, 0))
  }
  return { fetcher, asked, added, warned, flush }
}

test('nothing is fetched for English or Spanish, and nothing until a language is asked for', async () => {
  const { fetcher, asked, flush } = setUp()
  await Promise.all([fetcher.want('en'), fetcher.want('es'), flush()])
  expect(asked).toEqual([])
  expect(fetcher.pack('es')).toBeUndefined()
})

test("a language's pack and its two font files are fetched the first time it is asked for, and once only", async () => {
  const { fetcher, asked, flush } = setUp()
  const first = fetcher.want('ja')
  expect(fetcher.pack('ja')).toBeUndefined()
  await flush()
  await first
  expect(fetcher.pack('ja')?.settings).toBe('ja settings')
  await Promise.all([fetcher.want('ja'), flush()])
  expect(asked).toEqual(['pack ja', '/ja400', '/ja700'])
  expect(fetcher.fetched()).toEqual(['pack ja', 'ja-400.woff2', 'ja-700.woff2'])
})

test('a language without letters of its own fetches only its pack', async () => {
  const { fetcher, asked, flush } = setUp()
  await Promise.all([fetcher.want('pt'), flush()])
  expect(asked).toEqual(['pack pt'])
})

test('a pack that fails warns once, naming the language, shows nothing, and the next ask tries again', async () => {
  const { fetcher, asked, warned, flush } = setUp(['pack pt'])
  await Promise.all([fetcher.want('pt'), flush()])
  expect(fetcher.pack('pt')).toBeUndefined()
  expect(warned).toHaveLength(1)
  expect(warned[0]).toContain('pt')
  await Promise.all([fetcher.want('pt'), flush()])
  expect(asked).toEqual(['pack pt', 'pack pt'])
})

test('a font that fails warns once, naming the file, and the next ask tries that file again', async () => {
  const { fetcher, asked, warned, flush } = setUp(['/ja700'])
  await Promise.all([fetcher.want('ja'), flush()])
  expect(warned).toEqual([expect.stringContaining('ja-700.woff2')])
  await Promise.all([fetcher.want('ja'), flush()])
  expect(asked.filter((one) => one === '/ja700')).toHaveLength(2)
  expect(asked.filter((one) => one === '/ja400')).toHaveLength(1)
})

test('at start-up the Latin letters load, and the wider Latin set is only registered with its range', async () => {
  const { fetcher, asked, added, flush } = setUp()
  await Promise.all([fetcher.latin(), flush()])
  expect(asked).toEqual(['/latin'])
  expect(added).toEqual([
    {
      family: 'Noto Sans',
      source: 'url(/latin)',
      weight: '100 900',
      range: 'U+0000-00FF',
    },
    {
      family: 'Noto Sans',
      source: 'url(/ext)',
      weight: '100 900',
      range: 'U+0100-02BA',
    },
  ])
})

test('the Latin file failing at start-up does not hold the game: one warning, and it settles', async () => {
  const { fetcher, warned, flush } = setUp(['/latin'])
  await Promise.all([fetcher.latin(), flush()])
  expect(warned).toEqual([expect.stringContaining('latin.woff2')])
})
