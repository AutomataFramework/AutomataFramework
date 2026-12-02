// An oxlint plugin with one rule, `full-words/type-parameter-names`: a type parameter is named with a full word,
// `Game<GameState>` not `Game<G>` (owner, 2026-12-02 04:55 UTC: "I prefer we use full words").

type Node = { name?: string | { name?: string }; key?: { name?: string } }
type Context = { report(problem: { node: unknown; message: string }): void }

const nameOf = (node: Node): string =>
  typeof node.name === 'string' ? node.name : typeof node.name?.name === 'string' ? node.name.name : ''

const typeParameterNames = {
  meta: {
    type: 'problem',
    docs: { description: 'Type parameters are named with full words, such as GameState, never one letter.' },
  },
  create(context: Context) {
    const check = (node: unknown, name: string): void => {
      if (name.length !== 1) return
      context.report({
        node,
        message: `The type parameter "${name}" is one letter. Name it with a full word that says what it is, such as GameState.`,
      })
    }
    return {
      TSTypeParameter: (node: Node) => check(node, nameOf(node)),
      // A mapped type's key, `[Key in keyof Shape]`: written as `key` in newer trees, a type parameter in older ones.
      TSMappedType: (node: Node) => {
        if (node.key) check(node, node.key.name ?? '')
      },
    }
  },
}

export default {
  meta: { name: 'full-words' },
  rules: { 'type-parameter-names': typeParameterNames },
}
