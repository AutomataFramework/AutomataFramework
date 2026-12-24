import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative } from 'node:path'
import { compile } from '@inlang/paraglide-js'
import type { Plugin } from 'vite'

/** What the page imports to get the game's own words: Paraglide's compiled messages, or none. */
const wordsId = 'virtual:automata/words'
/**
 * Where the page keeps them: `wordsGlobal` in `words.ts`, written out here so the plugin (run by Node) and the shell (run
 * in the page) share no code chunk.
 */
const wordsGlobal = '__automataWords'

/** `notes.json` holds notes for translators and no words. */
const holdsWords = (file: string) => file.endsWith('.json') && file !== 'notes.json'
/** The folders under `messages/` that hold words: the folder itself, and each area for a big game. */
function areasOf(folder: string, area = ''): string[] {
  const here = join(folder, area)
  const entries = readdirSync(here, { withFileTypes: true })
  const own = entries.some((entry) => entry.isFile() && holdsWords(entry.name)) ? [area] : []
  return [
    ...own,
    ...entries
      .filter((entry) => entry.isDirectory())
      .toSorted((a, b) => a.name.localeCompare(b.name))
      .flatMap((entry) => areasOf(folder, area ? `${area}/${entry.name}` : entry.name)),
  ]
}

/** The languages the game lists in `public/automata.json`, the one source of them; English when it lists none. */
function languagesOf(root: string): string[] {
  try {
    const { languages } = JSON.parse(readFileSync(join(root, 'public/automata.json'), 'utf8')) as {
      languages?: string[]
    }
    return languages && languages.length > 0 ? languages : ['en']
  } catch {
    return ['en']
  }
}

/** Writes the game's Paraglide project from its `messages/` and languages, and compiles its words into `outdir`. */
export async function compileWords(root: string, outdir: string): Promise<boolean> {
  const folder = join(root, 'messages')
  const areas = existsSync(folder) ? areasOf(folder) : []
  if (areas.length === 0) return false
  const languages = languagesOf(root)
  const own = join(outdir, '..')
  const project = join(own, 'project.inlang')
  mkdirSync(project, { recursive: true })
  // Paraglide reads a project's paths from the folder that holds it.
  const fromProject = (path: string): string => relative(own, path).replaceAll('\\', '/')
  const settings = {
    $schema: 'https://inlang.com/schema/project-settings',
    baseLocale: languages.includes('en') ? 'en' : languages[0],
    locales: languages,
    modules: [fromProject(createRequire(import.meta.url).resolve('@inlang/plugin-message-format'))],
    'plugin.inlang.messageFormat': {
      pathPattern: areas.map((area) => `./${fromProject(join(folder, area, '{locale}.json'))}`),
    },
  }
  writeFileSync(join(project, 'settings.json'), `${JSON.stringify(settings, null, 2)}\n`)
  await compile({ project, outdir, strategy: ['globalVariable', 'baseLocale'], emitGitIgnore: false })
  return true
}

/**
 * The framework's Vite plugin (a Plugin, and an Adapter from a game's `messages/` to Paraglide): with it in
 * `vite.config.ts`, a game's own words in `messages/<language>.json`, or split by area in
 * `messages/<area>/<language>.json`, are compiled by Paraglide in exactly the languages `public/automata.json` lists,
 * and reach `startGame` with no Paraglide project and no import line (Convention over Configuration). A word missing
 * in one language falls back to English. A game with no `messages/` gets the shell's words alone. While the game runs
 * with `npm run dev`, a changed words file is compiled again and the page reloads.
 */
export function automata(options: { root?: string } = {}): Plugin {
  let root = options.root ?? process.cwd()
  let outdir = ''
  let hasWords = false
  return {
    name: 'automata',
    configResolved(config) {
      root = options.root ?? config.root
      outdir = join(root, 'node_modules', '.automata', 'paraglide')
    },
    async buildStart() {
      hasWords = await compileWords(root, outdir)
    },
    configureServer(server) {
      const folder = join(root, 'messages')
      server.watcher.add([folder, join(root, 'public', 'automata.json')])
      const again = async (path: string): Promise<void> => {
        if (!path.startsWith(folder) && !path.endsWith('automata.json')) return
        hasWords = await compileWords(root, outdir)
        const loaded = server.moduleGraph.getModuleById(`\0${wordsId}`)
        if (loaded) server.moduleGraph.invalidateModule(loaded)
        server.ws.send({ type: 'full-reload' })
      }
      for (const event of ['add', 'change', 'unlink'] as const) server.watcher.on(event, (path) => void again(path))
    },
    resolveId: (id) => (id === wordsId ? `\0${wordsId}` : undefined),
    load(id) {
      if (id !== `\0${wordsId}`) return undefined
      if (!hasWords) return 'export {}'
      return `export * from ${JSON.stringify(join(outdir, 'messages.js').replaceAll('\\', '/'))}`
    },
    // Before Vite reads the page, so the script below is bundled like the game's own code, and runs before it.
    transformIndexHtml: {
      order: 'pre',
      handler: () => [
        {
          tag: 'script',
          attrs: { type: 'module' },
          children: `import * as words from '${wordsId}'\nglobalThis.${wordsGlobal} = words`,
          injectTo: 'head-prepend',
        },
      ],
    },
  }
}
