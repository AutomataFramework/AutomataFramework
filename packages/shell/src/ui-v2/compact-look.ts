import type { Plugin } from 'vite'

// Keep the complete stylesheet in the starter. Expand repeated selectors and declarations
// once when the module loads, before addLook passes the original text to the browser.
const repeated = [
  '.automata-shell',
  '[data-part=',
  'var(--',
  'border-radius:',
  'background:',
  '@container',
  'height:',
  'width:',
  'display:',
  'position:',
]

export function compactLook() {
  return {
    name: 'automata-shell-look',
    apply: 'build',
    enforce: 'post',
    transform(code: string, id: string) {
      if (!id.endsWith('/shell/src/screens/styles/shell.css?inline')) return
      const literal = /^export default (".*");?$/s.exec(code.trim())?.[1]
      if (!literal) return
      let css: string = JSON.parse(literal)
      if (/~\d/.test(css)) return
      for (const [index, text] of repeated.entries()) css = css.replaceAll(text, '~' + index)
      return `const parts = ${JSON.stringify(repeated)}
        export default ${JSON.stringify(css)}.replace(/~(\\d)/g, (_, index) => parts[index])`
    },
  } satisfies Plugin
}
