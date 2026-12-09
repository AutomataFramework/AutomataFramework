import type { Plugin } from 'vite'

/** Atop each chunk of the `?debug` library: its licence, which goes with every copy (the full text ships beside it). */
export const debugLicence =
  '/*! jsimgui (c) 2025 Mori and Dear ImGui (c) Omar Cornut, MIT licence: see THIRD_PARTY_NOTICES.md */'

/**
 * In a game's build, puts the licence line back atop each chunk that holds the library, after the minifier has dropped
 * every comment. The library is known by its own files, or, from the shell's `dist/`, by the line atop its chunk there.
 * The line goes before the chunk's first line, so the source map's lines still match.
 */
export function keepDebugLicence(): Plugin {
  const holding = new Set<string>()
  return {
    name: 'automata:debug-licence',
    apply: 'build',
    transform(code, id) {
      if (id.includes('jsimgui') || code.startsWith(debugLicence)) holding.add(id)
    },
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle))
        if (chunk.type === 'chunk' && chunk.moduleIds.some((id) => holding.has(id)) && !chunk.code.startsWith('/*!'))
          chunk.code = debugLicence + chunk.code
    },
  }
}
