// Files a program writes are marked `linguist-generated` in `.gitattributes`, so GitHub folds them away in pull
// requests (owner, 2026-12-08). Both ways: every file in a generated folder is marked, and nothing else is.
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'

/** Folders whose files a program writes. Paraglide's compiler writes the shell's compiled words. */
export const generatedFolders = [
  'packages/shell/compiled/',
  'packages/tools/skills/',
  'packages/tools/docs/',
  'packages/create-automata/template-3d/.agents/skills/',
  'packages/create-automata/template-3d/.claude/skills/',
  'site/.well-known/agent-skills/index.json',
  'llms.txt',
  'llms-full.txt',
  'packages/create-automata/template/.agents/skills/',
  'packages/create-automata/template/.claude/skills/',
]

function git(args: string[], input = ''): string[] {
  return execFileSync('git', args, { input, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
    .split('\n')
    .filter(Boolean)
}

/** The tracked files whose `linguist-generated` attribute is `true`. */
function markedFiles(): string[] {
  const files = git(['ls-files'])
  const marked: string[] = []
  for (const line of git(['check-attr', '--stdin', 'linguist-generated'], files.join('\n') + '\n')) {
    const [path, , value] = line.split(': ')
    if (value === 'true' && path !== undefined) marked.push(path)
  }
  return marked
}

test('every file in a generated folder is marked generated', () => {
  const generated = git(['ls-files', '--', ...generatedFolders])
  expect(generated.length).toBeGreaterThan(0)
  const marked = new Set(markedFiles())
  expect(generated.filter((path) => !marked.has(path))).toEqual([])
})

test('no hand-written file is marked generated', () => {
  const outside = markedFiles().filter((path) => !generatedFolders.some((folder) => path.startsWith(folder)))
  expect(outside).toEqual([])
})
