import { readFileSync } from 'node:fs'
import { SignatureKind, SymbolFlags } from 'typescript/unstable/sync'
import { publicApi } from './characterization/inventory.ts'

const starter = readFileSync('README.md', 'utf8')
const calls = new Set(Array.from(starter.matchAll(/(?<![.\w])(\w+)\(/g), (match) => match[1]))
let checked = 0
const reports = publicApi((checker, item) => {
  const symbol = item.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item
  const node = symbol.declarations[0]?.resolve()
  if (!node || node.getSourceFile().fileName.includes('node_modules')) return ''
  checked++
  // A variable's comment precedes the entire export statement.
  const leading = node
    .getSourceFile()
    .text.slice(0, node.getStart())
    .replace(/(?:export )?(?:declare )?(?:const|let|var) $/, '')
    .trimEnd()
  const comment = leading.slice(leading.lastIndexOf('/*'))
  const doc = comment.endsWith('*/') ? comment : ''
  const missing: string[] = []
  if (!/^\/\*\*[\s*]*[^\s*@/]/.test(doc)) missing.push('summary')
  const type = symbol.flags & SymbolFlags.Value ? checker.getTypeOfSymbol(symbol) : undefined
  const call = type && checker.getSignaturesOfType(type, SignatureKind.Call)[0]
  if (call) {
    const parameters = call
      .getParameters()
      .map((param) => param.name)
      .filter((name) => !doc.includes('@param ' + name + ' '))
    if (parameters.length) missing.push('parameters ' + parameters.join(', '))
    if (calls.has(item.name) && !doc.includes('@example')) missing.push('starter example')
  }
  return missing.length ? item.name + ' — ' + missing.join(', ') : ''
})

let gaps = 0
for (const [entry, rows] of Object.entries(reports)) {
  for (const row of rows.filter((value) => value.includes(' — '))) {
    console.log(entry, row)
    gaps++
  }
}
console.log(checked + ' first-party export entries checked, ' + gaps + ' with documentation gaps.')
