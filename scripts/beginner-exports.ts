import { globSync, readFileSync } from 'node:fs'
import { parseSync } from 'rolldown/utils'
import { typescriptBlocks } from './typescript-blocks.ts'

function collectImports(file: string, code: string, names: Set<string>) {
  const { program, errors } = parseSync('example.ts', code)
  if (errors.length) throw Error(file + ': ' + errors[0]!.message)
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration' || !statement.source.value.startsWith('@automataframework/')) continue
    for (const specifier of statement.specifiers) {
      if (specifier.type !== 'ImportSpecifier') throw Error('Expected named framework imports in ' + file)
      const { imported } = specifier
      names.add(statement.source.value + ' ' + (imported.type === 'Identifier' ? imported.name : imported.value))
    }
  }
}

export function beginnerExports() {
  const names = new Set<string>()
  const files = ['README.md', 'docs/cheatsheet.md']
  for (const template of ['template', 'template-3d']) {
    const sources = globSync('packages/create-automata/' + template + '/src/**/*.ts')
    if (!sources.length) throw Error('Missing starter sources for ' + template)
    files.push(...sources)
  }
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    const blocks = file.endsWith('.md') ? typescriptBlocks(text) : [text]
    if (!blocks.length) throw Error('Missing TypeScript in ' + file)
    for (const code of blocks) collectImports(file, code, names)
  }
  return names
}
