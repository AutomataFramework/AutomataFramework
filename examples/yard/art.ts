import { sprite } from '../cellar/art.ts'
import { grain } from '../cellar/stone.ts'

const colours = {
  k: 0x1e1934,
  b: 0x41518a,
  t: 0x329599,
  h: 0x79e2cc,
  d: 0x753447,
  r: 0xd95036,
  o: 0xff9b40,
  y: 0xffdf86,
  w: 0xfff8df,
  s: 0xb57443,
}
const wanderer = [
  '       kk        ',
  '      khkk       ',
  '     khtttk      ',
  '    khttbbk    y ',
  '    ktttbbk   yoy',
  '   kkkkkkkkk  kok',
  '  krrrrrrrdkk  s ',
  '   kykkkykk    s ',
  '   kkssskk     s ',
  '  kkooorrkk    s ',
  ' krroorrdbkk   s ',
  'krkkhtttbbkkk  s ',
  'dk khtttbbkkyyks ',
  '  khhttbtbk kk s ',
  '  khttbbtbk    s ',
  ' khhttbbtbbk   s ',
  ' khttbbbtbbk   s ',
  'khtttbbbtbbbk  s ',
  'kkkkkkkkkkkkk  s ',
  '   kksk ksk    s ',
  '   kkkk kkkk   k ',
]
const cat = [
  ' k     k     ',
  ' kokkkok     ',
  ' krrrrrk   kk',
  'krykrykrok krk',
  'krrrrrrk  krk',
  ' kkyyyk  krk ',
  ' krwwrrk krk ',
  ' krwwrrkkrk  ',
  'krrwwrrrkk   ',
  'kkkkkkkkk    ',
]
const lantern = [
  '       yy       ',
  '      y  y      ',
  '     kkkkkk     ',
  '    kyooooyk    ',
  '   kkkkkkkkkk   ',
  '   ksyyyyyysk   ',
  '   ksyoowoysk   ',
  '   ksyowwwysk   ',
  '   ksyowwwysk   ',
  '   ksyywwyysk   ',
  '   ksyooyoysk   ',
  '   kkkkkkkkkk   ',
  '     kssssk     ',
  '      kkkk      ',
]
function landscape(garden: boolean) {
  const canvas = new OffscreenCanvas(640, 1600)
  const brush = canvas.getContext('2d')!
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    brush.fillStyle = colour
    brush.fillRect(Math.floor(x), Math.floor(y) + 620, w, h)
  }
  const sky = ['#252044', '#363062', '#50427e', '#715191', '#a65f91', '#ee827e', '#ffb47e', '#ffda92']
  for (let y = -620; y < 120; y += 4) rect(0, y, 640, 4, sky[Math.max(0, Math.floor((y + 140) / 32))]!)
  for (let y = -620; y < 45; y += 2) {
    const middle = 300 + Math.round(115 * Math.sin(y / 98))
    const spread = 82 + Math.round(19 * Math.cos(y / 26))
    for (const factor of [1.9, 1.3, 0.75]) {
      const half = Math.floor(spread * factor + grain(y, 3, 23) * 9)
      rect(middle - half, y, 2 * half, 2, '#ab78d51a')
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = grain(i, 0, 42) * 640,
      y = grain(i, 1, 35) * 182 - 132
    const width = 20 + Math.floor(grain(i, 5, 34) * 67)
    rect(x, y, width, 3, '#fdaaba40')
    rect(x + 12, y - 3, Math.floor(width * 0.5), 4, '#fec7be30')
  }
  for (let i = 0; i < 650; i++) {
    const x = grain(i, 0, 5) * 640,
      y = grain(i, 0, 9) * 654 - 620
    rect(x, y, 2, 1, '#fff4bf')
    if (i % 12 === 0) {
      rect(x - 1, y, 5, 1, '#fff4bf')
      rect(x + 1, y - 2, 1, 5, '#fff4bf')
    }
  }
  if (garden)
    for (let y = -23; y <= 23; y++) {
      const span = Math.round(Math.sqrt(529 - y * y))
      rect(482 - span, 40 + y, span * 2 + 1, 1, '#fff2b5')
    }
  for (const [index, colour] of ['#9f5b87', '#663e73', '#37305c'].entries()) {
    for (let x = 0; x < 640; x += 2) {
      const ridge =
        Math.sin((x * Math.PI) / 80 + index) + Math.sin((x * Math.PI) / 40 + index) + grain(x, 1, index) * 0.35
      const y = 62 + index * 17 + Math.round(8 * ridge)
      rect(x, y, 2, 125 - y, colour)
    }
  }
  function pine(x: number, y: number, h: number) {
    rect(x - 3, y - h, 6, h, '#211f3c')
    for (let i = 0; i < h - 10; i += 2) {
      const span = Math.floor(i * 0.23 + (i % 16) * 0.6)
      rect(x - span, y - h + i, 2 * span, 2, '#201f39')
      rect(x - span, y - h + i, Math.floor(span * 0.7), 2, '#30425c')
    }
  }
  for (let i = 0; i < 65; i++) pine(i * 10, 120, 17 + Math.floor(grain(i, 1, 5) * 29))
  for (const x of [12, 52, 86, 560, 601, 630]) pine(x, 132, 70 + Math.floor(75 * grain(x, 5, 3)))
  rect(0, 116, 640, 864, '#385359')
  for (let y = 120; y < 980; y += 12)
    for (let x = -14; x < 640; x += 28) {
      const left = x + (y % 24)
      const radius = Math.hypot((left - 320) * 0.65, (y - 202) * 1.25)
      const path = garden && (radius < 138 || Math.abs(left - 305 - 55 * Math.sin(y / 90)) < 76)
      const palette = path ? ['#a59187', '#ae968b', '#b79e8e', '#b4a093'] : ['#496664', '#4c7367', '#50776a', '#446461']
      rect(left, y, 27, 11, palette[Math.floor(grain(x, y, 7) * 4)]!)
      rect(left + 2, y, 22, 1, path ? '#c9ae94' : '#578173')
      rect(left, y + 10, 25, 1, path ? '#796e71' : '#36585a')
      if (grain(x, y, 1) > 0.55) rect(left + 6, y + 4, 6, 2, path ? '#988683' : '#36585a')
    }
  for (let i = 0; i < 1700; i++) {
    const x = grain(i, 1, 9) * 640,
      y = grain(i, 3, 7) * 848 + 125
    if (garden && (Math.abs(x - 320) < 120 || Math.hypot((x - 320) * 0.65, (y - 202) * 1.25) < 143)) continue
    rect(x - 4, y, 10, 2, '#254450')
    rect(x, y - 6, 2, 7, '#8aa657')
    rect(x - 3, y - 3, 3, 3, '#709650')
    if (i % 4 === 0) rect(x - 1, y - 7, 4, 3, i % 8 ? '#feaf71' : '#ff82a1')
  }
  for (const y of [113, 314, 566, 818]) {
    for (const x of [0, 410]) {
      rect(x, y, 230, 8, '#39283e')
      rect(x, y, 230, 2, '#d98b62')
      rect(x, y + 11, 230, 5, '#5a3843')
      for (let i = 0; i < 230; i += 44) {
        rect(x + i, y - 6, 9, 29, '#38253b')
        rect(x + i + 1, y - 5, 5, 26, '#965047')
        rect(x + i, y - 6, 9, 3, '#ffc078')
      }
    }
  }
  if (!garden)
    for (let i = 0; i < 68; i++) {
      const x = grain(i, 9, 6) * 640,
        y = grain(i, 4, 13) * 750 + 180
      pine(x, y, Math.floor(grain(i, 2, 39) * 65) + 50)
    }
  return canvas.convertToBlob()
}
export function artwork() {
  return new Map([
    ['garden', landscape(true)],
    ['hills', landscape(false)],
    ['wanderer', sprite(wanderer, colours)],
    ['cat', sprite(cat, colours)],
    ['lantern', sprite(lantern, colours)],
    [
      'barrel',
      sprite(
        [
          '  kkkkkkkkkkkk  ',
          ' kssssssssssssk ',
          'ksossssdsssdsssk',
          'kbbbbbbbbbbbbbbk',
          'ksossssdsssdsssk',
          'ksossssdsssdsssk',
          'ksossssdsssdsssk',
          'ksossssdsssdsssk',
          'ksossssdsssdsssk',
          'kbbbbbbbbbbbbbbk',
          'kssosssdsssdsssk',
          ' kssssssssssssk ',
          '  kkkkkkkkkkkk  ',
        ],
        colours,
      ),
    ],
  ])
}
