// The keeper in a yellow raincoat, drawn in letters: a body, and legs to put under it.
import { type Letters, letterPaint, strip } from './canvas.ts'

const palette = {
  k: '#23233a',
  y: '#ffd23f',
  Y: '#e8962e',
  h: '#fff0a8',
  w: '#ffe2c4',
  p: '#ff9f8a',
  b: '#e2503f',
  B: '#a8323a',
  g: '#fff6d8',
  G: '#d9b26a',
}

const hood = [
  '........kkkk............',
  '.......kyyyyk...........',
  '......kyhyyyykk.........',
  '.....kyhyyyyyyyk........',
  '.....kyyYkkkkkkyk.......',
  '....kyyYkwwwwwwk........',
  '....kyyYkwwkwwkk........',
  '....kyyYkwwkwwkk........',
  '....kyyYkwpwwwwk........',
  '.....kyyYkkkkkk.........',
]
const coat = [
  '.....kyyyyyyyyk.........',
  '....kyyYyyyyyyyk........',
  '....kyYkyyyyyyYk........',
  '....kwwkyyyyyyYk........',
  '....kkkyyyyyyyYk........',
  '.....kYYYYYYYYYk........',
  '......kkkkkkkkk.........',
]
const armsUp = [
  '..kk.kyyyyyyyyk.kk......',
  '.kwwkyyYyyyyyyykwwk.....',
  '..kkyyYyyyyyyyyYkk......',
  '...kkkyyyyyyyyYk........',
  '.....kyyyyyyyyYk........',
  '.....kYYYYYYYYYk........',
  '......kkkkkkkkk.........',
]
const ringing = [
  '.....kyyyyyyyyykkk......',
  '....kyyYyyyyyyyYwwk.....',
  '....kyYkyyyyyyYkkgk.....',
  '....kwwkyyyyyyYkgGgk....',
  '....kkkyyyyyyyYkgGgk....',
  '.....kYYYYYYYYYkkkkk....',
  '......kkkkkkkkk..k......',
]
const legs = {
  stand: ['......kbk..kbk..........', '......kbbk.kbbk.........', '......kkkk.kkkk.........'],
  apart: ['.....kbk....kbk.........', '....kBbk.....kbbk.......', '....kkk......kkkk.......'],
  pass: ['.......kbkkbk...........', '.......kbbkBk...........', '.......kkkkkk...........'],
  behind: ['....kBkk..kbk...........', '....kk.k..kbbk..........', '..........kkkk..........'],
  tucked: ['......kbbkbbk...........', '.......kkkkk............', '........................'],
  kickA: ['.....kbk...kBk..........', '....kbk.....kBk.........', '....kk.......kk.........'],
  kickB: ['.......kbkkBk...........', '......kbbk.kBk..........', '......kkk...kk..........'],
}
const blank = '.'.repeat(24)
const figure = (torso: readonly string[], feet: readonly string[], drop = 0): string[] => {
  const rows = [...hood, ...torso, ...feet]
  const above = 24 - 1 - rows.length + drop
  return [...Array<string>(above).fill(blank), ...rows, ...Array<string>(Math.max(0, 1 - drop)).fill(blank)]
}

/** Standing, breathing, four running, rising, falling, two swimming and ringing. */
const keeperFrames: readonly Letters[] = [
  figure(coat, legs.stand),
  figure(coat.slice(0, 6), legs.stand, 0),
  figure(coat, legs.apart),
  figure(coat, legs.pass, -1),
  figure(coat, legs.behind),
  figure(coat, legs.pass, -1),
  figure(coat, legs.tucked),
  figure(armsUp, legs.apart),
  figure(armsUp, legs.kickA),
  figure(coat, legs.kickB),
  figure(ringing, legs.stand),
].map((rows) => ({ rows, palette }))

export const keeperSheet = () => strip(24, keeperFrames.length, (cell, x, y) => letterPaint(keeperFrames[cell]!, x, y))
