import { posix as path } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'

type Reference = { start: number; end: number; value: string }

export function references(file: string, text: string, offset = 0): Reference[] {
  if (file.endsWith('.svelte'))
    return [...text.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g)].flatMap((match) =>
      references(
        file + (match[1] === 'style' ? '.css' : '.ts'),
        match[2]!,
        offset + match.index + match[0].indexOf('>') + 1,
      ),
    )
  const found: Reference[] = []
  function add(source: Reference) {
    found.push({ start: offset + source.start + 1, end: offset + source.end - 1, value: source.value })
  }
  if (file.endsWith('.css')) {
    for (const match of text.matchAll(/@(?:import|source)\s+(?:url\(\s*)?(['"])([^'"]+)\1/g)) {
      const end = match.index + match[0].length
      add({ start: end - match[2]!.length - 2, end, value: match[2]! })
    }
  } else if (/\.[cm]?[jt]s$/.test(file)) {
    const { program, errors } = parseSync(file, text)
    if (errors.length) throw Error(file + ': ' + errors[0]!.message)
    new Visitor({
      ImportDeclaration: ({ source }) => add(source),
      ExportAllDeclaration: ({ source }) => add(source),
      ExportNamedDeclaration: ({ source }) => {
        if (source) add(source)
      },
      TSImportType: ({ source }) => add(source),
      ImportExpression: ({ source }) => {
        if (source.type === 'TSAsExpression') source = source.expression
        if (source.type === 'Literal' && typeof source.value === 'string') add({ ...source, value: source.value })
        if (source.type === 'TemplateLiteral' && !source.expressions.length)
          add({ ...source, value: source.quasis[0]!.value.raw })
      },
    }).visit(program)
  }
  return found
}

export type ModuleMap = Record<string, Record<string, string[]>>

function partMoves(root: string, moduleName: string, part: string, files: string[]) {
  const [origin, rename] = part.split(':')
  const folder = root + 'features/' + origin
  const matches = files.filter((file) => file === folder || file.startsWith(folder + '/'))
  if (!matches.length) throw Error('Missing ' + folder)
  return matches.map((file) => {
    const leaf = rename ?? (file === folder ? path.basename(file) : path.relative(folder, file))
    const target = root + moduleName + '/' + leaf
    if (!leaf || path.normalize(target) !== target || leaf.includes('\\')) throw Error('Invalid destination ' + target)
    return [file, target] as const
  })
}

// A folder contributes its files to one module. Use "folder/file.ts:new-name.ts" for collisions.
export function destinations(plan: ModuleMap, files: string[]) {
  const moves = new Map<string, string>()
  const targets = new Set<string>()
  for (const [name, modules] of Object.entries(plan)) {
    if (!/^[a-z0-9-]+$/.test(name) || !Object.keys(modules).length) throw Error('Invalid package ' + name)
    const root = 'packages/' + name + '/src/'
    for (const [moduleName, parts] of Object.entries(modules)) {
      if (!/^[a-z0-9-]+$/.test(moduleName)) throw Error(moduleName)
      for (const part of parts) {
        for (const [file, target] of partMoves(root, moduleName, part, files)) {
          if (moves.has(file) || targets.has(target) || files.includes(target)) throw Error('Duplicate move ' + target)
          moves.set(file, target)
          targets.add(target)
        }
      }
    }
    for (const file of files)
      if (file.startsWith(root + 'features/') && !moves.has(file)) throw Error('Unmapped ' + file)
  }
  return moves
}

function relocated(target: string, moves: Map<string, string>) {
  if (!target.includes('*')) return moves.get(target) ?? target
  const pattern = new Bun.Glob(target)
  const matches = [...moves].filter(([file]) => pattern.match(file))
  if (!matches.length) return target
  const folders = new Set(matches.map(([, file]) => path.dirname(file)))
  if (folders.size !== 1) throw Error('Split source glob ' + target)
  return path.join(path.dirname(matches[0]![1]), path.basename(target))
}

export function rewrite(file: string, text: string, moves: Map<string, string>) {
  const destination = moves.get(file) ?? file
  for (const { start, end, value } of references(file, text).toReversed()) {
    if (!value.startsWith('.')) continue
    const [specifier, suffix = ''] = value.split(/(?=\?)/, 2)
    const original = path.join(path.dirname(file), specifier!)
    const target = relocated(original, moves)
    if (file === destination && target === original) continue
    const relative = path.relative(path.dirname(destination), target)
    const replacement = (relative.startsWith('.') ? '' : './') + relative + suffix
    text = text.slice(0, start) + replacement + text.slice(end)
  }
  return text
}
