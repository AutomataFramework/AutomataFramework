import {
  isBindingElement,
  isBindingPattern,
  isParameterDeclaration,
  isVariableDeclaration,
  isVariableStatement,
} from 'typescript/unstable/ast/is'
import { SignatureKind, SymbolFlags, type Symbol } from 'typescript/unstable/sync'
import { publicApi } from './characterization/inventory.ts'
import { beginnerExports } from './beginner-exports.ts'

function namedParameter(parameter: Symbol) {
  const node = parameter.declarations[0]?.resolve()
  // TypeScript assigns names like __0 to destructured arguments. Authors never see those names.
  return !(node && isParameterDeclaration(node) && isBindingPattern(node.name))
}

const remaining = beginnerExports()
const beginnerOnly = process.argv.includes('--beginner')
const missingDeclarations = new Set<string>()
let checked = 0
const reports = publicApi((checker, item, entry) => {
  const used = remaining.delete(entry + ' ' + item.name)
  if (beginnerOnly && !used) return ''
  const symbol = item.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item
  const node = symbol.declarations[0]?.resolve()
  if (!node || node.getSourceFile().fileName.includes('node_modules')) {
    if (used) throw Error('Missing beginner declaration for ' + entry + ' ' + item.name)
    return ''
  }
  checked++
  // TypeScript emits one declaration comment for the whole statement, even for destructured exports.
  let statement = node
  if (isVariableDeclaration(node) || isBindingElement(node)) {
    while (statement.parent && !isVariableStatement(statement)) statement = statement.parent
  }
  const leading = node.getSourceFile().text.slice(0, statement.getStart()).trimEnd()
  const comment = leading.slice(leading.lastIndexOf('/*'))
  const doc = comment.endsWith('*/') ? comment : ''
  const missing: string[] = []
  if (!/^\/\*\*[\s*]*[^\s*@/]/.test(doc)) missing.push('summary')
  const type = symbol.flags & SymbolFlags.Value ? checker.getTypeOfSymbol(symbol) : undefined
  const calls = type ? checker.getSignaturesOfType(type, SignatureKind.Call) : []
  if (calls.length) {
    const documented = new Set(Array.from(doc.matchAll(/@param\s+(\w+)\s+-\s+[^\s*/@]/g), (match) => match[1]))
    const parameters = new Set(
      calls.flatMap((call) =>
        call
          .getParameters()
          .filter(namedParameter)
          .map((param) => param.name),
      ),
    )
    const absent = [...parameters].filter((name) => !documented.has(name))
    if (absent.length) missing.push('parameters ' + absent.join(', '))
    if (used && !/@example[\s*]+[^\s*/@]/.test(doc)) missing.push('beginner example')
  }
  if (!missing.length) return ''
  missingDeclarations.add(node.getSourceFile().fileName + ':' + node.getStart())
  return item.name + ' — ' + missing.join(', ')
})

if (remaining.size) throw Error('Unknown beginner exports: ' + [...remaining].join(', '))
let gaps = 0
for (const [entry, rows] of Object.entries(reports)) {
  for (const row of rows.filter((value) => value.includes(' — '))) {
    console.log(entry, row)
    gaps++
  }
}
const scope = beginnerOnly ? 'beginner' : 'first-party'
console.log(
  `${checked} ${scope} export entries checked, ${gaps} with documentation gaps (${missingDeclarations.size} unique declarations).`,
)
if (gaps) process.exitCode = 1
