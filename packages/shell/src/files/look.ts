import { readFileSync } from 'node:fs'
import type { ESTree, Plugin } from 'vite'

function visit(node: ESTree.Node, inspect: (node: ESTree.Node) => void) {
  inspect(node)
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) {
      for (const item of child) if (item?.type) visit(item, inspect)
    } else if (child?.type) visit(child, inspect)
  }
}

// Only specialize direct calls on unambiguous imports. A custom preset, shadowed
// binding or escaped factory must keep the runtime lighting decision.
function lighting(program: ESTree.Program, declaration: ESTree.ImportDeclaration) {
  const bindings = new Map<string, string>()
  for (const item of declaration.specifiers) {
    if (item.type !== 'ImportSpecifier' || item.imported.type !== 'Identifier') return
    bindings.set(item.local.name, item.imported.name)
  }
  const uses = new Map<string, number>()
  const count = (name: string, delta: number) => uses.set(name, (uses.get(name) ?? 0) + delta)
  const modes = new Set<string>()
  for (const statement of program.body) {
    if (statement === declaration) continue
    visit(statement, (node) => {
      if (node.type === 'Identifier') count(node.name, 1)
      if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') return
      const factory = node.callee.name
      if (bindings.get(factory) !== 'createLook') return
      const [preset] = node.arguments
      if (!preset) modes.add('physical')
      else {
        if (preset.type !== 'Identifier') return
        const name = bindings.get(preset.name)
        if (name === 'modern') modes.add('physical')
        else if (name && /^vintage(LowPixel|HighPixel)?$/.test(name)) modes.add('retro')
        else return
        count(preset.name, -1)
      }
      count(factory, -1)
    })
  }
  if (modes.size !== 1 || uses.has('setLook3D') || uses.has('setLook')) return
  for (const [name, imported] of bindings) if (/^(createLook|modern|vintage)/.test(imported) && uses.get(name)) return
  return [...modes][0]
}

export function singleLook() {
  const resolved = new Map<string, { file: string; physical: boolean }>()
  return {
    name: 'automata-single-look',
    apply: 'build',
    resolveId(id) {
      if (resolved.has(id)) return id
    },
    load(id) {
      const variant = resolved.get(id)
      if (!variant) return
      const code = readFileSync(variant.file, 'utf8')
      const lightings = variant.physical ? ['physical'] : ['retro', 'painted']
      return code
        .replace(/const lightings = \[[^\]]+\]/, 'const lightings = ' + JSON.stringify(lightings))
        .replace(/const alternate = physical \? screen : studio/, 'const alternate = undefined')
        .replace(/preset\.lighting === ['"]physical['"]/g, String(variant.physical))
    },
    async transform(code, id) {
      if (!code.includes('createLook') || !/\.[cm]?[jt]sx?$/.test(id)) return
      const program = this.parse(code)
      const imports = program.body.filter(
        (node) =>
          node.type === 'ImportDeclaration' &&
          node.specifiers.some(
            (item) =>
              item.type === 'ImportSpecifier' &&
              item.imported.type === 'Identifier' &&
              item.imported.name === 'createLook',
          ),
      )
      const declaration = imports[0]
      if (imports.length !== 1 || declaration?.type !== 'ImportDeclaration') return
      const mode = lighting(program, declaration)
      if (!mode) return
      // Follow the game's resolver, including aliases to the source entry in workspace builds.
      const { start, end, value } = declaration.source
      const source = await this.resolve(value, id)
      if (!source || source.external || !/\/3d\/(src|dist)\/look\.[jt]s$/.test(source.id.replaceAll('\\', '/'))) return
      const target = source.id + '?automata-light=' + mode
      resolved.set(target, { file: source.id, physical: mode === 'physical' })
      return code.slice(0, start) + JSON.stringify(target) + code.slice(end)
    },
  } satisfies Plugin
}
