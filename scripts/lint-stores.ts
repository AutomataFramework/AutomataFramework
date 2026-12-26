type Node = {
  type: string
  name?: string
  parent?: Node
  key?: Node
  id?: Node
  property?: Node
  callee?: Node
  params?: Node[]
  typeAnnotation?: Node
  typeName?: Node
}
type Context = { report(problem: { node: Node; message: string }): void }
const phases = new Set(['onStart', 'onTick', 'onPrepare', 'onDraw', 'update', 'command', 'observers'])

function inSystem(node: Node, names: Set<string>, flag = false) {
  for (let scope = node.parent; scope; scope = scope.parent) {
    if (scope.type === 'Property' && phases.has(scope.key?.name ?? ''))
      return !flag || !['onPrepare', 'onDraw'].includes(scope.key!.name!)
    if (scope.type === 'CallExpression' && scope.callee?.name === 'observe') return true
    if (!scope.params) continue
    const name = scope.id?.name ?? scope.parent?.id?.name
    if (name && names.has(name)) return true
    for (const parameter of scope.params) {
      const type = parameter.typeAnnotation?.typeAnnotation?.typeName?.name
      if (type === 'Simulation' || (!flag && type === 'SimulationView')) return true
    }
  }
  return false
}

export default {
  meta: { name: 'stores' },
  rules: {
    'outside-systems': {
      meta: { type: 'problem' },
      create(context: Context) {
        const names = new Set<string>()
        const ticks = new Set<string>()
        const calls: Node[] = []
        return {
          Identifier(node: Node) {
            if (!node.name) return
            for (let parent = node.parent; parent; parent = parent.parent) {
              if (parent.params) break
              if (
                (parent.type === 'Property' && phases.has(parent.key?.name ?? '')) ||
                (parent.type === 'CallExpression' && parent.callee?.name === 'observe')
              ) {
                if (!['onPrepare', 'onDraw'].includes(parent.key?.name ?? '')) ticks.add(node.name)
                names.add(node.name)
                break
              }
            }
          },
          CallExpression(node: Node) {
            const method = node.callee?.property?.name
            if (node.callee?.name === 'presentationFlagOn' || method === 'listen' || method === 'subscribe')
              calls.push(node)
          },
          'Program:exit'() {
            for (const node of calls) {
              const flag = node.callee?.name === 'presentationFlagOn'
              if (inSystem(node, flag ? ticks : names, flag))
                context.report({
                  node,
                  message: flag
                    ? 'Read presentationFlagOn only in onPrepare or onDraw.'
                    : 'Listen to stores outside systems and observers. Use an event in a system.',
                })
            }
          },
        }
      },
    },
  },
}
