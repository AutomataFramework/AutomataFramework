// Pad buttons as pictures drawn here, in the standard layout's places (A at the bottom, B on the right, X on the left,
// Y on the top), in the words' own colour. A part marked `cut` takes the strip's ground colour, so a letter reads as
// cut out of the button. Any input without a picture shows its words instead.

const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="0">${body}</svg>`
const letters = (x: number, y: number, size: number, words: string): string =>
  `<text class="cut" x="${x}" y="${y}" font-size="${size}" font-weight="800" text-anchor="middle">${words}</text>`

const face = (letter: string): string => svg(`<circle cx="12" cy="12" r="10"/>${letters(12, 16.3, 12, letter)}`)
const bumper = (words: string): string =>
  svg(`<rect x="1.5" y="7" width="21" height="10" rx="5"/>${letters(12, 15, 8, words)}`)
const trigger = (words: string): string =>
  svg(`<rect x="4" y="2" width="16" height="20" rx="6"/>${letters(12, 15.5, 8.5, words)}`)
const ring = (letter: string, cy: number): string =>
  `<circle cx="12" cy="${cy}" r="8" fill="none" stroke-width="2"/><circle cx="12" cy="${cy}" r="5"/>${letters(12, cy + 3, 8, letter)}`
const stick = (letter: string): string => svg(ring(letter, 12))
const stickPress = (letter: string): string =>
  svg(`${ring(letter, 9.5)}<path d="M12 18.5v4.5M9.5 20.5l2.5 2.5 2.5-2.5" fill="none" stroke-width="1.8"/>`)
const start = svg(
  '<rect x="3" y="7" width="18" height="10" rx="5"/><rect class="cut" x="8" y="9.4" width="8" height="1.2"/><rect class="cut" x="8" y="11.4" width="8" height="1.2"/><rect class="cut" x="8" y="13.4" width="8" height="1.2"/>',
)
const plus = '<path d="M8.5 2h7v6.5H22v7h-6.5V22h-7v-6.5H2v-7h6.5z" fill="none" stroke-width="1.6"/>'
const arm = {
  up: '<rect x="8.5" y="2" width="7" height="6.5"/>',
  down: '<rect x="8.5" y="15.5" width="7" height="6.5"/>',
  left: '<rect x="2" y="8.5" width="6.5" height="7"/>',
  right: '<rect x="15.5" y="8.5" width="6.5" height="7"/>',
}

/** Each pad input with a picture, and the message name a screen reader hears for it. */
const pictures: Record<string, { svg: string; word: string }> = {
  'button:0': { svg: face('A'), word: 'padA' },
  'button:1': { svg: face('B'), word: 'padB' },
  'button:2': { svg: face('X'), word: 'padX' },
  'button:3': { svg: face('Y'), word: 'padY' },
  'button:4': { svg: bumper('LB'), word: 'padLeftBumper' },
  'button:5': { svg: bumper('RB'), word: 'padRightBumper' },
  'button:6': { svg: trigger('LT'), word: 'padLeftTrigger' },
  'button:7': { svg: trigger('RT'), word: 'padRightTrigger' },
  'button:9': { svg: start, word: 'padStart' },
  'button:10': { svg: stickPress('L'), word: 'padLeftStickPress' },
  'button:11': { svg: stickPress('R'), word: 'padRightStickPress' },
  'button:12': { svg: svg(plus + arm.up), word: 'padDpadUp' },
  'button:13': { svg: svg(plus + arm.down), word: 'padDpadDown' },
  'button:14': { svg: svg(plus + arm.left), word: 'padDpadLeft' },
  'button:15': { svg: svg(plus + arm.right), word: 'padDpadRight' },
  'stick:left': { svg: stick('L'), word: 'padLeftStick' },
  'stick:right': { svg: stick('R'), word: 'padRightStick' },
  dpad: { svg: svg(plus), word: 'padDpad' },
}

/** A pad input's picture and its name (a message name), or undefined when it has none: then its words show. */
export const padPicture = (input: string): { svg: string; word: string } | undefined => pictures[input]
