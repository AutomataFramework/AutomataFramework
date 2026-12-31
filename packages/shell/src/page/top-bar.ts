// The top bar: a strip above the game, for a game shown on a web page such as an example. Its name on the left; on the
// right Full screen, Mute and a link to its code. It is plain page parts, not a screen: it never waits on the game, and
// its buttons work before the game has started.

/** What the bar reads and changes. Mute is the game's own Mute all sound, so the bar and the Sound screen agree. */
export type TopBarParts = {
  /** The page part the bar goes at the top of; the game's box sits below it. */
  root: HTMLElement
  /** Where the game's files are read, for "See the code". No link without it. */
  source?: string | undefined
  fullscreen: {
    can: boolean
    on: { get(): boolean; subscribe(listener: (on: boolean) => void): () => void }
    toggle(): void
  }
  muted: { get(): boolean; subscribe(listener: (on: boolean) => void): () => void }
  setMuted(on: boolean): void
  /** Look in the game’s words, then the shell’s, then plain text such as the manifest name. */
  word(name: string): string
  /** Called when the language changes, so the words follow. */
  languageChanged(listener: () => void): () => void
}

/** The bar's height in CSS pixels: a finger-sized button with room around it. */
const topBarHeight = 52

const styles = `
.automata-top-bar,.automata-top-bar button,.automata-top-bar a{
user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;}
.automata-top-bar{position:absolute;top:var(--automata-safe-top, 0px);left:0;right:0;height:${topBarHeight}px;box-sizing:border-box;display:flex;
touch-action:pan-y;align-items:center;gap:8px;
padding:0 calc(8px + var(--automata-safe-right, 0px)) 0 calc(16px + var(--automata-safe-left, 0px));
background:#14141c;color:#fff;border-bottom:1px solid #2e2e3a;
font:600 17px/1.2 var(--automata-letters,'Noto Sans'),system-ui,-apple-system,"Segoe UI",sans-serif;z-index:20}
.automata-top-bar h1{flex:1 1 auto;min-width:0;margin:0;font:inherit;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;
-webkit-line-clamp:2}
@media (max-width:400px){.automata-top-bar h1{font-size:14px;line-height:18px}}
.automata-top-bar .actions{display:flex;gap:4px;flex:none}
.automata-top-bar button,.automata-top-bar a{display:inline-flex;align-items:center;gap:8px;min-width:44px;height:44px;
padding:0 10px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;font-weight:500;
text-decoration:none;cursor:pointer;justify-content:center}
.automata-top-bar button:hover,.automata-top-bar a:hover{background:#2a2a36}
.automata-top-bar button:focus-visible,.automata-top-bar a:focus-visible{outline:3px solid #ffd23f;outline-offset:-3px}
.automata-top-bar [aria-pressed="true"]{background:#3a3a48}
.automata-top-bar svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;
stroke-linejoin:round}
.automata-top-bar svg.filled{fill:currentColor;stroke:none}
.automata-top-bar .label{display:none}
@media (min-width:720px){.automata-top-bar .label{display:inline}}
`

const icons = {
  fullscreen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  leave: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  sound:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  muted:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  // GitHub's mark, from its own icon set (Octicons, MIT).
  code: '<svg class="filled" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>',
}

/** One action: an icon and its words, the words shown beside it on a wide screen and always read out. */
function action(element: HTMLButtonElement | HTMLAnchorElement, icon: string, words: string): void {
  element.innerHTML = `${icon}<span class="label"></span>`
  const label = element.querySelector('.label') as HTMLElement
  label.textContent = words
  element.setAttribute('aria-label', words)
  element.title = words
}

/**
 * Puts the bar at the top of `root` and gives back its height, so the game's box starts below it (Observer: the
 * buttons follow the full-screen state, the Mute setting and the language as they change, from anywhere).
 */
export function openTopBar(parts: TopBarParts): { height: number } {
  const style = document.createElement('style')
  style.textContent = styles
  const bar = document.createElement('header')
  bar.className = 'automata-top-bar'
  const title = document.createElement('h1')
  const actions = document.createElement('div')
  actions.className = 'actions'
  bar.append(title, actions)

  const fullscreen = document.createElement('button')
  fullscreen.type = 'button'
  fullscreen.addEventListener('click', () => parts.fullscreen.toggle())
  const mute = document.createElement('button')
  mute.type = 'button'
  mute.addEventListener('click', () => parts.setMuted(!parts.muted.get()))
  const code = document.createElement('a')
  if (parts.source) {
    code.href = parts.source
    code.target = '_blank'
    code.rel = 'noopener noreferrer'
  }

  // A click or tap leaves the focus where it was, so a game key (Space, Enter) never presses a bar button again. Tab
  // still reaches each one.
  for (const element of [fullscreen, mute, code])
    element.addEventListener('mousedown', (event) => event.preventDefault())

  const draw = (): void => {
    title.textContent = parts.word('gameName')
    const full = parts.fullscreen.on.get()
    action(fullscreen, full ? icons.leave : icons.fullscreen, parts.word(full ? 'leaveFullscreen' : 'fullscreen'))
    const muted = parts.muted.get()
    action(mute, muted ? icons.muted : icons.sound, parts.word('muteButton'))
    mute.setAttribute('aria-pressed', String(muted))
    action(code, icons.code, parts.word('seeTheCode'))
  }
  draw()
  // Full screen only where the browser can put a page part full screen (not Safari on an iPhone).
  if (parts.fullscreen.can) actions.append(fullscreen)
  actions.append(mute)
  if (parts.source) actions.append(code)
  parts.fullscreen.on.subscribe(draw)
  parts.muted.subscribe(draw)
  parts.languageChanged(draw)
  parts.root.append(style, bar)
  return { height: topBarHeight }
}
