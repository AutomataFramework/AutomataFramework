import themesCss from '../ui-v2/themes.css?inline'
import css from './styles/shell.css?inline'

const id = 'automata-shell-look'

/** Puts the shell's look in the page, once: one `<style>` in the head, as the screens' own styles are. */
export function addLook(doc: Document = document): void {
  if (doc.getElementById(id)) return
  const style = doc.createElement('style')
  style.id = id
  style.textContent = css + '\n' + themesCss
  doc.head.append(style)
}
