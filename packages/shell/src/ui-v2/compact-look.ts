import type { Plugin } from 'vite'

// Keep the complete stylesheet in the starter. Expand repeated selectors and declarations
// once when the module loads, before addLook passes the original text to the browser.
export const repeated: readonly string[] = [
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
      if (!id.replaceAll('\\', '/').endsWith('/shell/src/screens/styles/shell.css?inline')) return
      const source = code.trim()
      if (!source.startsWith('export default "')) return
      let css: string
      try {
        css = JSON.parse(source.slice('export default '.length).replace(/;$/, ''))
      } catch {
        return
      }
      if (/~\d/.test(css)) return
      for (const [index, text] of repeated.entries()) css = css.replaceAll(text, '~' + index)
      return `const parts = ${JSON.stringify(repeated)}
        export default ${JSON.stringify(css)}.replace(/~(\\d)/g, (_, index) => parts[index])`
    },
  } satisfies Plugin
}
