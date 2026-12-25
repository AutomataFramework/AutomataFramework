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

function inSystem(node: Node, names: Set<string>) {
  for (let scope = node.parent; scope; scope = scope.parent) {
    if (scope.type === 'Property' && phases.has(scope.key?.name ?? '')) return true
    if (scope.type === 'CallExpression' && scope.callee?.name === 'observe') return true
    if (!scope.params) continue
    const name = scope.id?.name ?? scope.parent?.id?.name
    if (name && names.has(name)) return true
    for (const parameter of scope.params) {
      const type = parameter.typeAnnotation?.typeAnnotation?.typeName?.name
      if (type === 'Simulation' || type === 'SimulationView') return true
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
                names.add(node.name)
                break
              }
            }
          },
          CallExpression(node: Node) {
            const method = node.callee?.property?.name
            if (method === 'listen' || method === 'subscribe') calls.push(node)
          },
          'Program:exit'() {
            for (const node of calls)
              if (inSystem(node, names))
                context.report({
                  node,
                  message: 'Listen to stores outside systems and observers. Use an event in a system.',
                })
          },
        }
      },
    },
  },
}
