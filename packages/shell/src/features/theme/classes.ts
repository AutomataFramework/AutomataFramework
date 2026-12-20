// Each shell part's look as Tailwind classes on the theme's tokens: one way to style a screen (Convention over
// Configuration). Spacing is in tenths of the part's em (`p-11` is 1.1em); a part fills its `shape` with `[&>.shape_.body]`.
/** At More contrast 1, a raised part gets a 2 px outline in the words colour. */
const outlined = 'in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2'
const flat = '[&>.shape_.body]:fill-page'
/** A card: a bottom sheet on a narrow stage, a centred card from 600 px (a screen, a dialog). */
export const card = `relative isolate flex flex-col gap-8 min-h-0 min-w-0 w-full px-11 pb-13 @min-[600px]:w-[min(100%_-_2em,25em)] ${flat} [&>.shape_.body]:stroke-words [&>.shape_.body]:[stroke-width:var(--outline)] [&>.shape]:[filter:drop-shadow(0_0.5em_1.3em_rgba(0,0,0,0.35))]`
export const tall = 'max-h-[94%] pt-15 @min-[600px]:max-h-[calc(100%_-_1.4em)] @min-[600px]:pt-13'
/** The panel that moves the on-screen controls: a small card at the top, the game in view below it. */
export const short = 'max-h-[66%] pt-10 pointer-events-auto'
export const header = 'flex-none text-center'
export const eyebrow = 'm-0 text-[0.8em] font-semibold text-muted'
export const title = 'm-0 font-title font-bold leading-[1.1] tracking-[-0.01em] text-balance wrap-anywhere'
export const bigTitle = 'text-[length:min(1.9em,9cqw)]'
export const smallTitle = 'text-[length:min(1.3em,7cqw)]'
export const notice = 'm-0 text-center font-semibold'
export const words = 'm-0 font-normal text-muted text-center'
export const question = 'm-0 font-medium text-muted text-center text-pretty'
export const picture = 'max-w-full self-center'
/**
 * The list of a card's rows. It scrolls, so it cuts what sticks out of it: 10 px of room keeps a focus ring (grown 4 px,
 * stroked 3 px, and a hovered button grows a little more) whole on every side, and a key scrolls a row clear of the fade.
 */
export const list =
  'flex flex-col gap-5.5 min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] p-[10px] -m-[10px] scroll-pt-[10px] scroll-px-[10px] scroll-pb-[calc(2.2em+10px)]'
/** The last `--fade` (2.2em; a short list's 0.44em) fades while more is hidden below; the first too once scrolled. */
export const fades =
  '[-webkit-mask-image:linear-gradient(#000_calc(100%_-_var(--fade,2.2em)),transparent)] [mask-image:linear-gradient(#000_calc(100%_-_var(--fade,2.2em)),transparent)]'
export const fadesAbove =
  'scroll-pt-[calc(var(--fade,2.2em)+10px)] [-webkit-mask-image:linear-gradient(transparent,#000_var(--fade,2.2em))] [mask-image:linear-gradient(transparent,#000_var(--fade,2.2em))]'
export const fadesBoth =
  'scroll-pt-[calc(var(--fade,2.2em)+10px)] [-webkit-mask-image:linear-gradient(transparent,#000_var(--fade,2.2em),#000_calc(100%_-_var(--fade,2.2em)),transparent)] [mask-image:linear-gradient(transparent,#000_var(--fade,2.2em),#000_calc(100%_-_var(--fade,2.2em)),transparent)]'
const row = `relative isolate flex flex-none py-4 font-semibold ${outlined}`
const plain = 'text-button-words [&>.shape_.body]:fill-button'
const primary = 'text-primary-words [&>.shape_.body]:fill-primary'
const wide = 'w-full min-h-35'
/** A row that is not a button: a setting with its control on the right (steps, a slider, a key). */
export const setting = `${row} ${plain} ${wide} items-center justify-between flex-wrap gap-y-3 gap-x-10 px-11`
/** A row's label; one lining up on the left grows, keeps its longest word whole, and lets its setting drop under it. */
export const label = 'flex-[0_1_auto] min-w-0'
const growing = 'flex-[1_1_0] min-w-min'
/**
 * A button row. A menu's button keeps its label in the middle; one that shows a setting (a switch, a choice, the
 * language) puts its label on the left and the setting on the right. A row that opens a screen keeps its ">" at the right
 * end, with room on both sides so the label stays centred; on a screen of settings (`.rows`) it lines up with them.
 */
type Row = { main?: boolean; lineUp?: boolean; opens?: boolean; small?: boolean }
export function button(options: Row): Record<'button' | 'label', string> {
  const { main = false, lineUp = false, opens = false, small = false } = options
  const look = `${row} ${main ? primary : plain} ${small ? 'flex-none w-auto min-h-[2.75em]' : wide} items-center ${lineUp ? 'flex-wrap' : 'flex-nowrap'} gap-y-3 gap-x-10`
  const room = opens ? (lineUp ? 'pl-11 pr-24' : 'px-24 in-[.rows]:pl-11') : 'px-11'
  const side = lineUp
    ? 'justify-between text-left'
    : `justify-center text-center${opens ? ' in-[.rows]:justify-between in-[.rows]:text-left' : ''}`
  return {
    button: `${look} ${room} ${side}`,
    label: lineUp ? growing : opens ? `${label} in-[.rows]:flex-auto` : label,
  }
}
export const save = (main: boolean): string =>
  `${row} ${main ? primary : plain} ${wide} flex-col items-start justify-center gap-1 flex-nowrap px-11 text-left`
export const small = 'text-[0.8em] font-normal opacity-80'
export const says = 'block font-normal text-[0.85em] opacity-85'
export const value = 'flex-none font-normal opacity-85'
export const chevron = 'absolute right-11 top-1/2 [transform:translateY(-50%)]'
export const tick = 'flex-none w-[1.2em] text-center font-bold'
/** A palette's player colour, before its name. */
export const swatch = 'inline-block size-[0.9em] rounded-full mr-[0.35em] align-[-0.1em] border border-line'
/** The − and + of a row of steps, and the level between them with its pips. */
export const stepper = 'flex flex-none items-center gap-2.5 ml-auto'
export const step = `relative isolate size-[44px] flex flex-none items-center justify-center text-[1.3em] leading-none disabled:opacity-35 disabled:cursor-default ${flat} ${outlined} in-[.contrast-2]:text-words in-[.contrast-2]:[&>.shape_.body]:stroke-words in-[.contrast-2]:[&>.shape_.body]:stroke-2`
export const level = 'flex flex-col items-center gap-2.5 min-w-[4.4em] text-center text-[0.9em]'
export const pips = 'flex gap-[4px]'
export const pip = (on: boolean): string => `block w-[16px] h-[6px] rounded-[3px] ${on ? 'bg-primary' : 'bg-line'}`
/** A key cap: the key, pad button or click an action is on; a switch's word, track and knob (right when on). */
export const key = `in-[.contrast-2]:text-words relative isolate flex flex-none items-center justify-center min-w-[5em] min-h-[44px] px-8 py-0 ${flat} ${outlined}`
/** A stick's four keys after a swap: a long line of words, so it shrinks and wraps inside its row instead. */
export const stickKeys = `in-[.contrast-2]:text-words relative isolate flex flex-initial min-w-0 items-center justify-center min-h-[44px] px-4 py-2 text-center leading-tight [overflow-wrap:anywhere] ${flat} ${outlined}`
export const switchSide = 'flex flex-none items-center gap-6 ml-auto'
export const track = 'relative block w-[46px] h-[26px] rounded-[9px] bg-line in-aria-checked:bg-primary'
export const knob =
  'absolute top-1/2 left-[3px] size-[20px] -mt-[10px] rounded-[6px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] in-aria-checked:[transform:translateX(20px)]'
/** A slider row: its ring shows while its input has the focus from a key. */
export const slider = `${setting} pointer-events-auto has-[input:focus-visible]:[&>.shape_.ring]:stroke-focus has-[input:focus-visible]:[&>.shape_.ring]:stroke-3`
export const out = 'flex-none min-w-[2.5em] text-right tabular-nums'
export const range =
  'appearance-none [background:none] h-[44px] flex-[1_1_100%] m-0 min-w-0 cursor-pointer focus-visible:outline-none [&::-webkit-slider-runnable-track]:h-[10px] [&::-webkit-slider-runnable-track]:rounded-[4px] [&::-webkit-slider-runnable-track]:[background:linear-gradient(90deg,var(--primary)_var(--p),var(--line)_var(--p))] [&::-moz-range-track]:h-[10px] [&::-moz-range-track]:rounded-[4px] [&::-moz-range-track]:[background:linear-gradient(90deg,var(--primary)_var(--p),var(--line)_var(--p))] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-[28px] [&::-webkit-slider-thumb]:rounded-[9px] [&::-webkit-slider-thumb]:[background:var(--page)] [&::-webkit-slider-thumb]:[border:2px_solid_var(--primary)] [&::-webkit-slider-thumb]:-mt-[9px] [&::-moz-range-thumb]:size-[28px] [&::-moz-range-thumb]:rounded-[9px] [&::-moz-range-thumb]:[background:var(--page)] [&::-moz-range-thumb]:[border:2px_solid_var(--primary)]'
/** A line of the credits: the role small and quiet, the names under it. */
export const credit = 'flex flex-col items-center justify-center gap-0.5 min-h-[2.8em] font-semibold'
export const role = 'text-[0.8em] font-normal text-muted'
/** The quiet "‹ Back" under a card's rows. */
export const back =
  'self-center min-h-[44px] px-12 py-0 font-semibold text-muted focus-visible:outline-3 focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:rounded-[8px]'
/** The splash: the game's name over its own colours, the whole stage one button that skips it. */
export const splash =
  'absolute inset-0 flex flex-col items-center justify-center gap-10 text-center p-15 cursor-pointer bg-page text-words pointer-events-auto focus-visible:outline-3 focus-visible:outline-focus focus-visible:-outline-offset-8'
export const logo = 'flex flex-col items-center gap-4'
export const name = 'font-title text-[2.4em] font-extrabold leading-none tracking-[-0.02em]'
export const skip = 'absolute inset-x-0 bottom-16 text-[0.9em] text-muted'
/** A pop-up: a small card at the bottom middle of the stage, its words, maybe a button, and a ×. */
export const popups =
  'absolute z-4 left-1/2 bottom-[calc(0.7em+var(--safe-bottom,0px))] [transform:translateX(-50%)] flex flex-col gap-5 w-[min(100%_-_1.4em,26em)] pointer-events-none'
export const popupLabel =
  'flex-auto [&_.mark]:inline! [&_.mark]:font-bold [&_.mark_svg]:inline-block [&_.mark_svg]:align-[-0.14em] [&_.mark_svg]:mr-[0.25em]'
export const popup = `relative isolate flex items-center gap-6 py-5.5 pr-5 pl-10 short-box:py-3 text-words font-semibold pointer-events-auto ${flat} [&>.shape_.body]:stroke-words [&>.shape_.body]:[stroke-width:var(--outline)] [&>.shape]:[filter:drop-shadow(0_0.4em_1em_rgba(0,0,0,0.35))]`
export const close = 'flex-none size-[44px] text-[1.4em] leading-none text-inherit'
/** The loading screen: words over a bar, black and white before any theme is read. */
export const loading =
  'absolute inset-0 z-5 flex items-center justify-center bg-black text-white [font:600_calc(17px*var(--ts,1))/1.4_var(--automata-letters,Noto_Sans),system-ui,sans-serif]'
export const loadingBox = 'w-[min(100%_-_3em,20em)] text-center'
export const loadingWords = 'mt-0 mx-0 mb-6'
export const bar = 'h-[0.75em] rounded-full bg-[color-mix(in_srgb,currentColor_22%,transparent)] overflow-hidden'
export const filled = 'h-full rounded-[inherit] bg-current'
/** A game's cues as words: plain, high-contrast lines low in the middle, over the game and under the screens. */
export const captions =
  'absolute left-1/2 bottom-[18%] [transform:translateX(-50%)] flex flex-col items-center gap-4 max-w-[min(90%,36em)] pointer-events-none'
export const caption =
  'm-0 inline-flex gap-5 py-3.5 px-8 rounded-[0.5em] bg-[rgb(0_0_0/0.82)] text-white text-[length:calc(18px*var(--ts))] font-semibold leading-[1.3] text-center'

export const insetFocus = 'focus-visible:outline-3 focus-visible:outline-focus focus-visible:-outline-offset-3'
