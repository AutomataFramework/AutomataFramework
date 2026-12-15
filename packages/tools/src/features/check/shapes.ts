import type { Manifest, Problem } from '@automataframework/core'

const lineOf = (text: string, kind: string): number => {
  const at = text.split('\n').findIndex((line) => line.includes(`"kind"`) && line.includes(`"${kind}"`))
  return at < 0 ? 1 : at + 1
}

/**
 * Each kind of file the game lists that has no shape: neither one of the framework's (`known`) nor one the game wrote
 * in `"kinds"`. Named once per kind, on the first line that lists it.
 */
export function shapelessProblems(text: string, manifest: Manifest, known: ReadonlySet<string>): Problem[] {
  const own = new Set((manifest.kinds ?? []).map((one) => one.kind))
  const kinds = [...new Set(manifest.content.map((entry) => entry.kind))]
  return kinds
    .filter((kind) => !known.has(kind) && !own.has(kind))
    .map((kind) => ({
      file: 'public/automata.json',
      line: lineOf(text, kind),
      message: `"${kind}" files have no shape written down yet.`,
      fix: `Write one in public/content/kinds/${kind}.json (run automata content to see what it starts with).`,
    }))
}
