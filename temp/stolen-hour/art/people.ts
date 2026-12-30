// The people of Quillbrook: nine cells each, three ways of facing by three steps of a walk.
import { colour } from './canvas.ts'
import { Canvas } from './paint.ts'

type Look = {
  skin: string
  hair: string
  coat: string
  trim: string
  legs: string
  hat?: string
  apron?: string
  beard?: true
  long?: true
  bun?: true
}
export const people: Readonly<Record<string, Look>> = {
  wren: { skin: '#e8b48c', hair: '#5a2e24', coat: '#c98a3c', trim: '#f2cf7a', legs: '#4a3a52', hat: '#8a5a2c' },
  mayor: {
    skin: '#f0c4a4',
    hair: '#d8d4e0',
    coat: '#7b3a6c',
    trim: '#ffd27a',
    legs: '#3a2c48',
    hat: '#2c2340',
    long: true,
  },
  odette: {
    skin: '#a86f4c',
    hair: '#2a1a20',
    coat: '#d8604e',
    trim: '#fff3dc',
    legs: '#6b3440',
    apron: '#fff3dc',
    bun: true,
  },
  pell: {
    skin: '#d9a47c',
    hair: '#3a2c20',
    coat: '#3f8a80',
    trim: '#ffb347',
    legs: '#4a4030',
    hat: '#5f3f7a',
    beard: true,
  },
  ivo: { skin: '#f0cfb0', hair: '#b0a49a', coat: '#4a6a4e', trim: '#d8c48a', legs: '#4a4238', apron: '#8a6448' },
  bram: {
    skin: '#8a5a3c',
    hair: '#1c1420',
    coat: '#2f5a9a',
    trim: '#e8ecf4',
    legs: '#26304a',
    hat: '#e8ecf4',
    beard: true,
  },
  marla: { skin: '#e2b090', hair: '#c4502c', coat: '#4c4670', trim: '#ffcf6b', legs: '#2c2844', long: true },
}

const cells = 24
function person(look: Look, facing: 0 | 1 | 2, step: 0 | 1 | 2) {
  const canvas = new Canvas(cells, cells)
  const bob = step ? 0 : 1
  const y = 3 + bob
  const side = facing === 2
  const middle = 12
  // Legs. One foot lifts at a time.
  const left = step === 1 ? 2 : 0
  const right = step === 2 ? 2 : 0
  const apart = side ? (step === 1 ? 3 : step === 2 ? -1 : 1) : 3
  canvas.box([middle - 1 - apart + (side ? 1 : 0), 17, 3, 5 - left], look.legs)
  canvas.box([middle - 1 + (side ? apart - 1 : 2), 17, 3, 5 - right], look.legs)
  // Coat, a little wider at the hem.
  canvas.box([middle - 4, y + 9, side ? 7 : 8, 8], look.coat)
  canvas.box([middle - 5, y + 13, side ? 9 : 10, 4 - bob], look.coat)
  canvas.box([middle - 5, y + 16 - bob, side ? 9 : 10, 1], colour('#120c22', 0.35))
  const swing = step === 1 ? 1 : step === 2 ? -1 : 0
  if (side)
    canvas
      .box([middle - 1 + swing, y + 10, 2, 6], colour('#120c22', 0.3))
      .box([middle - 1 + swing, y + 15, 2, 2], look.skin)
  else {
    canvas.box([middle - 6, y + 10 + swing, 2, 5], look.coat).box([middle + 4, y + 10 - swing, 2, 5], look.coat)
    canvas.box([middle - 6, y + 15 + swing, 2, 1], look.skin).box([middle + 4, y + 15 - swing, 2, 1], look.skin)
  }
  if (facing === 0) {
    if (look.apron) canvas.box([middle - 3, y + 11, 6, 6], look.apron)
    else canvas.box([middle - 1, y + 10, 1, 6], look.trim).box([middle, y + 10, 1, 6], colour('#120c22', 0.25))
    canvas.box([middle - 3, y + 9, 6, 1], look.trim)
  } else canvas.box([middle - 4, y + 9, side ? 7 : 8, 1], look.trim)
  // Head.
  canvas.box([middle - 4, y + 2, 8, 7], look.skin).box([middle - 3, y + 1, 6, 9], look.skin)
  if (facing === 1) canvas.box([middle - 4, y + 1, 8, 8], look.hair)
  else {
    canvas.box([middle - 4, y + 1, 8, 3], look.hair)
    if (side) canvas.box([middle - 4, y + 3, 3, 5], look.hair)
    else canvas.box([middle - 4, y + 3, 1, 3], look.hair).box([middle + 3, y + 3, 1, 3], look.hair)
    const eyes = side ? [middle + 1] : [middle - 2, middle + 1]
    for (const x of eyes) canvas.box([x, y + 5, 1, 2], '#241a35')
    if (look.beard) canvas.box([side ? middle - 1 : middle - 3, y + 7, side ? 5 : 6, 3], look.hair)
    else if (!side) canvas.box([middle - 1, y + 8, 2, 1], colour('#8a3a3a', 0.6))
  }
  if (look.long)
    canvas.box([middle - 5, y + 3, 2, 8], look.hair).box([middle + (side ? -4 : 3), y + 3, 2, 8], look.hair)
  if (look.bun) canvas.disc(side ? middle - 4 : middle, y, 2.4, 2, look.hair)
  if (look.hat)
    canvas
      .box([middle - 6, y + 1, side ? 13 : 12, 2], look.hat)
      .box([middle - 4, y - 2, 8, 3], look.hat)
      .box([middle - 4, y, 8, 1], look.trim)
  return canvas.outline('#1c1430')
}

export function sheet(name: string) {
  const strip = new Canvas(cells * 9, cells)
  for (let at = 0; at < 9; at += 1)
    strip.stamp(person(people[name]!, Math.floor(at / 3) as 0 | 1 | 2, (at % 3) as 0 | 1 | 2), at * cells, 0)
  return strip.png()
}
