import type { ThemeStyle } from './tokens.ts'

type Theme = {
  readonly [key: string]: unknown
  readonly style?: ThemeStyle | undefined
  readonly tokens?: Readonly<Partial<Record<string, string>>> | undefined
}

type ShellRoot = {
  dataset: DOMStringMap
  style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>
}

export function applyTheme(root: ShellRoot, theme: Theme | undefined): () => void {
  root.dataset.theme = theme?.style ?? 'base'
  const overrides = Object.entries(theme?.tokens ?? {}).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  )
  for (const [name, value] of overrides) root.style.setProperty(name, value)
  return () => {
    for (const [name] of overrides) root.style.removeProperty(name)
    delete root.dataset.theme
  }
}
