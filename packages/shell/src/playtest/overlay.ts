import type { ReadableAtom } from 'nanostores'
import type { View } from '../host/host.ts'

const css = `
:where([data-automata-playtest]) button {
  font:inherit; margin:0; padding:0; border:0; cursor:pointer; pointer-events:auto;
  touch-action:manipulation; -webkit-tap-highlight-color:transparent; -webkit-font-smoothing:var(--smooth,antialiased)
}
[data-automata-playtest] button {
  display:inline-flex; align-items:center; justify-content:center; box-sizing:border-box;
  min-height:44px; min-width:44px; border-radius:var(--r-ctl,10px)
}
[data-automata-playtest] button:focus-visible { outline:3px solid var(--focus,#2f5bff); outline-offset:2px }
[data-automata-playtest] svg { width:1.2em; height:1.2em; shape-rendering:var(--icon-render,auto) }
[data-automata-playtest=corner] {
  position:absolute; z-index:4; left:calc(var(--safe-left,0px) + .7em);
  top:calc(var(--safe-top,0px) + 3.4em)
}
.layer:has([data-automata-playtest=corner]) .fps { top:calc(var(--safe-top,0px) + 58px * var(--ts,1)) }
.layer:has(.fps) [data-automata-playtest=corner] { top:calc(var(--safe-top,0px) + 3.4em + 26px) }
[data-automata-playtest=corner] button {
  position:relative; width:44px; height:44px; background:var(--hud-bg-strong,var(--hud-bg,rgb(8 10 14 / .7)));
  color:var(--ink,#f4f6f9); box-shadow:var(--hud-frame,inset 0 0 0 1px rgb(255 255 255 / .3));
  -webkit-backdrop-filter:var(--hud-blur,none); backdrop-filter:var(--hud-blur,none)
}
[data-automata-playtest=corner] svg { width:22px; height:22px }
[data-automata-playtest=corner] button::after {
  content:''; position:absolute; top:5px; right:5px; width:8px; height:8px;
  border-radius:var(--r-round,50%); background:#ff5a4f; box-shadow:0 0 0 2px #05070a
}
[data-automata-playtest=card] {
  flex:none; display:flex; justify-content:center; padding-top:.75em; border-top:1px solid var(--line,var(--hair,#c9d1d9))
}
@container (width < 600px) { [data-automata-playtest=card] { padding-bottom:var(--safe-bottom,0px) } }
[data-automata-playtest=card] button {
  gap:.35em; padding:0 .85em; font-size:.85em; font-weight:600;
  border:1.5px solid var(--muted,var(--ink-3,#4c5866)); background:var(--button,var(--fill-1,#e2e7ec));
  color:var(--button-words,var(--ink,#131a22)); box-shadow:var(--btn-frame,none)
}`

export function mountSave(
  box: HTMLElement,
  view: ReadableAtom<View>,
  endScreen: () => string | undefined,
  label: () => string,
  save: () => void,
) {
  const style = document.createElement('style')
  style.textContent = css
  box.append(style)
  const layer = box.querySelector<HTMLElement>('.automata-shell .layer')!
  const container = document.createElement('div')
  const button = document.createElement('button')
  button.type = 'button'
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 16.5v3h16v-3"/></svg>`
  const text = document.createTextNode('')
  button.append(text)
  button.addEventListener('click', save)
  container.append(button)
  function place() {
    const current = view.get()
    const playing = current.kind === 'play'
    const end = current.kind === 'screen' && current.screen.id === endScreen()
    const target = playing ? layer : end ? layer.querySelector('section.screen') : null
    if (!target || layer.querySelector('.modal')) return container.remove()
    if (container.parentElement === target) return
    container.dataset.automataPlaytest = playing ? 'corner' : 'card'
    button.ariaLabel = label()
    text.data = playing ? '' : label()
    target.append(container)
  }
  // End cards are keyed and may remount when a dialog closes without a view change.
  new MutationObserver(place).observe(layer, { childList: true, subtree: true })
  view.subscribe(() => queueMicrotask(place))
}
