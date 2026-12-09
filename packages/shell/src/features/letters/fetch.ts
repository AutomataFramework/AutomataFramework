/** The shell's words in one language, by message name, with `{name}` places. */
export type Pack = Record<string, string>
/** One of the shell's font files, as `fonts.json` lists it, and its address in the built game. */
export type FontFile = {
  file: string
  family: string
  weight: string
  unicodeRange?: string
  language?: string
  address: string
}
type Face = { load(): Promise<unknown> }

/**
 * A language's pack and letters behind one Proxy: each is fetched the first time its language is asked for, once a
 * visit, and until it is there (or for good, if it fails) the answer is what is there: no pack, the device's letters.
 * A failure warns once and is tried again on the next ask. The one loader for packs and fonts.
 */
export function createFetcher(options: {
  fonts: FontFile[]
  readPack(code: string): Promise<Pack> | undefined
  face(family: string, source: string, descriptors: FontFaceDescriptors): Face
  add(face: Face): void
  warn(words: string): void
}) {
  const packs = new Map<string, Pack>()
  const asked = new Map<string, Promise<void>>()
  const fetched: string[] = []
  /** Runs `load` once for `name`; a failure warns, and forgets the ask so the next one tries again. */
  const once = (name: string, load: () => Promise<unknown> | undefined, failed: string): Promise<void> => {
    const known = asked.get(name)
    if (known) return known
    const loading = load()
    if (!loading) return Promise.resolve()
    fetched.push(name)
    const settled = loading.then(
      () => {},
      () => {
        asked.delete(name)
        options.warn(failed)
      },
    )
    asked.set(name, settled)
    return settled
  }
  const fontOf = (font: FontFile, load: boolean): Promise<void> => {
    const descriptors = { weight: font.weight, ...(font.unicodeRange ? { unicodeRange: font.unicodeRange } : {}) }
    return once(
      font.file,
      () => {
        const face = options.face(font.family, `url(${font.address})`, descriptors)
        options.add(face)
        return load ? face.load() : undefined
      },
      `The letters in ${font.file} could not be fetched: the device's own letters show instead.`,
    )
  }
  return {
    /** The pack of `code`, once it is there. */
    pack: (code: string): Pack | undefined => packs.get(code),
    /** What has been fetched this visit, packs and font files, in order. */
    fetched: (): string[] => [...fetched],
    /** Asks for the pack and the letters of `code`; settles when both have arrived or failed, never throws. */
    async want(code: string): Promise<void> {
      const words = once(
        `pack ${code}`,
        () => options.readPack(code)?.then((pack) => void packs.set(code, pack)),
        `The menus' words in "${code}" could not be fetched: they show in English instead.`,
      )
      await Promise.all([words, ...options.fonts.filter((font) => font.language === code).map((f) => fontOf(f, true))])
    },
    /** The Latin letters at start-up: the first set loaded, the wider set registered by its range only. */
    latin: async (): Promise<void> =>
      void (await Promise.all(options.fonts.filter((font) => !font.language).map((f, at) => fontOf(f, at === 0)))),
  }
}
