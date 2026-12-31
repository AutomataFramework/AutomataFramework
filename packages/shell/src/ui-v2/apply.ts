import type { Theme } from '../formats/screen-schemas.ts'

type ShellRoot = {
  dataset: DOMStringMap
  style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>
}

export function applyTheme(root: ShellRoot, theme: Theme | undefined): () => void {
  root.dataset.theme = theme?.style ?? 'base'
  const overrides = Object.entries(theme?.tokens ?? {})
  for (const [name, value] of overrides) root.style.setProperty(name, value)
  return () => {
    for (const [name] of overrides) root.style.removeProperty(name)
    delete root.dataset.theme
  }
}
