import { clamp } from '@automataframework/core'
type Scope = Readonly<Record<string, number>>
type Term = (scope: Scope) => number
const operators = new Map<string, [number, (left: number, right: number) => number]>([
  ['==', [1, (a, b) => Number(a === b)]],
  ['!=', [1, (a, b) => Number(a !== b)]],
  ['<', [2, (a, b) => Number(a < b)]],
  ['>', [2, (a, b) => Number(a > b)]],
  ['<=', [2, (a, b) => Number(a <= b)]],
  ['>=', [2, (a, b) => Number(a >= b)]],
  ['+', [3, (a, b) => a + b]],
  ['-', [3, (a, b) => a - b]],
  ['*', [4, (a, b) => a * b]],
  ['/', [4, (a, b) => a / b]],
  ['%', [4, (a, b) => a % b]],
])
const unary = new Map([
  ['abs', Math.abs],
  ['round', Math.round],
  ['ceil', Math.ceil],
  ['floor', Math.floor],
])
function finite(value: number) {
  if (!Number.isFinite(value)) throw Error('Expected a finite number.')
  return value
}
function call(name: string, args: Term[]): Term {
  const single = unary.get(name)
  if (single && args.length === 1) return (scope) => single(args[0]!(scope))
  if ((name === 'min' || name === 'max') && args.length)
    return (scope) => Math[name](...args.map((term) => term(scope)))
  if (name === 'clamp' && args.length === 3) return (scope) => clamp(args[0]!(scope), args[1]!(scope), args[2]!(scope))
  throw Error('Unknown function or wrong number of arguments: ' + name)
}
/**
 * Compiles a number or expression into an evaluable term.
 * @param source - Numeric literal or expression text.
 */
export function expression(source: number | string): Term {
  if (typeof source === 'number') return () => finite(source)
  if (source.length > 1024) throw Error('Expression too long.')
  const tokens = source.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z_]\w*|[<>=!]=|\S/gi) ?? []
  if (tokens.length > 256) throw Error('Too many terms.')
  let cursor = 0
  function take(token: string) {
    if (tokens[cursor] !== token) return false
    cursor++
    return true
  }
  function need(token: string) {
    if (!take(token)) throw Error('Expected ' + token)
  }
  function atom(): Term {
    if (take('(')) {
      const term = parse()
      need(')')
      return term
    }
    if (take('-')) {
      const term = atom()
      return (scope) => -term(scope)
    }
    if (take('+')) return atom()
    const name = tokens[cursor++]
    if (!name) throw Error('Missing term.')
    if (/^[\d.]/.test(name)) {
      const value = finite(Number(name))
      return () => value
    }
    if (!/^[a-z_]/i.test(name)) throw Error('Unexpected token: ' + name)
    if (take('(')) {
      const args = [parse()]
      while (take(',')) args.push(parse())
      need(')')
      return call(name, args)
    }
    return (scope) => {
      if (!Object.hasOwn(scope, name)) throw Error('Unknown variable: ' + name)
      return finite(scope[name]!)
    }
  }
  function parse(minimum = 0): Term {
    let left = atom()
    for (;;) {
      const op = operators.get(tokens[cursor]!)
      if (!op || op[0] < minimum) break
      cursor++
      const first: Term = left,
        right = parse(op[0] + 1)
      left = (scope) => finite(op[1](first(scope), right(scope)))
    }
    if (!minimum && take('?')) {
      const yes = parse()
      need(':')
      const no = parse()
      return (scope) => (left(scope) ? yes(scope) : no(scope))
    }
    return left
  }
  const term = parse()
  if (cursor !== tokens.length) throw Error('Unexpected token: ' + tokens[cursor])
  return term
}
