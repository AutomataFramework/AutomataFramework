import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'

const input = z.object({
  kind: z.enum(['system', 'shader', 'module']).describe('Code to add.'),
  name: z
    .string()
    .regex(/^[a-z][a-zA-Z0-9]*(?:-[a-zA-Z0-9]+)*$/)
    .describe('Name of the new file.'),
})
type Request = z.output<typeof input>

function source({ kind, name }: Request, symbol: string) {
  if (kind === 'system')
    return `import type { Simulation } from '@automataframework/core'

export function ${symbol}(_simulation: Simulation) {}
`
  if (kind === 'module')
    return `import type { Module } from '@automataframework/core'

export const ${symbol}: Module = {
  name: '${name}',
  build(_engine) {},
}
`
  return `import type { ShaderModule } from '@automataframework/core'

export const ${symbol}: ShaderModule = {
  name: '${name}',
  features: [],
  parameters: [],
  inputs: [{ name: 'ink', type: 'vec4' }],
  build({ input }) {
    return { colour: input('ink') }
  },
}
`
}
function wired(text: string, kind: Request['kind'], symbol: string) {
  const start = 'export const game = defineGame({'
  const parts = text.split(start)
  if (parts.length !== 2 || new RegExp('\\b' + symbol + '\\b').test(text)) return
  const game = parts[1]!
  let next = game
  if (kind === 'shader') {
    if (/module[23]D\(\{ shaders: \[/.test(game))
      next = game.replace(/module[23]D\(\{ shaders: \[/, '$&' + symbol + ', ')
    else
      next = game
        .replace('module2D()', `module2D({ shaders: [${symbol}] })`)
        .replace('module3D({ scene:', `module3D({ shaders: [${symbol}], scene:`)
  } else {
    const field = kind === 'system' ? 'onTick' : 'modules'
    next = game.replace(field + ': [', '$&' + symbol + ', ')
  }
  if (next !== game) return parts[0] + start + next
}
export const scaffold = {
  input,
  summary: 'Add a system, shader or module to the game.',
  async run(request: Request, io: Io) {
    const { kind, name } = request
    const symbol = kind + '_' + name.replaceAll('-', '_')
    const path = `${kind}s/${name}.ts`
    const file = join(io.cwd, 'src', path)
    const line = `import { ${symbol} } from './${path}'`
    mkdirSync(dirname(file), { recursive: true })
    try {
      writeFileSync(file, source(request, symbol), { flag: 'wx' })
    } catch (error) {
      return fail([
        {
          file: 'src/' + path,
          line: 1,
          message: 'Cannot create ' + path + ': ' + (error as NodeJS.ErrnoException).code,
          fix: 'Choose an unused name.',
        },
      ])
    }
    const main = join(io.cwd, 'src/main.ts')
    const entry = existsSync(main) ? readFileSync(main, 'utf8') : ''
    const separate =
      /^import \{ startGame \} from '@automataframework\/shell'\s+import \{ game \} from '\.\/game.ts'\s+startGame\(game\)\s*$/.test(
        entry,
      )
    const target = separate ? join(io.cwd, 'src/game.ts') : main
    const text = existsSync(target) ? readFileSync(target, 'utf8') : ''
    const next = wired(text, kind, symbol)
    const files = ['src/' + path]
    if (next) {
      writeFileSync(target, line + (text.includes('\r\n') ? '\r\n' : '\n') + next)
      files.push(separate ? 'src/game.ts' : 'src/main.ts')
    } else {
      io.say(line)
      io.say((kind === 'system' ? 'onTick' : kind === 'shader' ? 'shaders' : 'modules') + ': [' + symbol + '],')
    }
    io.say('Created src/' + path + '.')
    return ok({ files })
  },
}
