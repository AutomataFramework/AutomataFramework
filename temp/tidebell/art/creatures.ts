// Crabs, jellies, urchins and the things to find, in rows of square cells.
import { type Letters, type Paint, blend, clear, colour, letterPaint, picture, strip } from './canvas.ts'

const letters = (palette: Letters['palette'], ...frames: readonly string[][]) =>
  strip(16, frames.length, (cell, x, y) => letterPaint({ rows: frames[cell]!, palette }, x, y))
const pad = (rows: readonly string[]) => [...Array<string>(16 - rows.length).fill('.'.repeat(16)), ...rows]

const crabColours = {
  k: '#33162a',
  r: '#ff5b4d',
  R: '#c9334a',
  l: '#ffa07a',
  w: '#fff6e0',
  s: '#b98a5e',
  S: '#7a5a4a',
  t: '#e6c08a',
}
const crab = () =>
  letters(
    crabColours,
    pad([
      '.kk..........kk.',
      'krrk.kk..kk.krrk',
      'kr.k.wk..kw.k.rk',
      'krrkkrkkkkrkkrrk',
      '.kkkrrllllrrkkk.',
      '..krrrrrrrrrrk..',
      '..krRrrrrrrRrk..',
      '...kRRRRRRRRk...',
      '..kRkkRkkRkkRk..',
      '..k..k....k..k..',
    ]),
    pad([
      'kk............kk',
      'rrk..kk..kk..krr',
      'r.kk.kw..wk.kk.r',
      'krrkkrkkkkrkkrrk',
      '.kkkrrllllrrkkk.',
      '..krrrrrrrrrrk..',
      '..krRrrrrrrRrk..',
      '...kRRRRRRRRk...',
      '...kRkRkkRkRk...',
      '....k.k..k.k....',
    ]),
    pad([
      '.....kkkkkk.....',
      '...kkttssttkk...',
      '..ktssttssttsk..',
      '..ksSssttssSsk..',
      '.ktsSSssssSSstk.',
      '.ksssSSSSSSsssk.',
      '.kSSSSSSSSSSSSk.',
      '..kkkkkkkkkkkk..',
    ]),
  )

const jellyColours = { k: '#4a1f6b', v: '#d67bff', V: '#9a4fe0', h: '#ffd9ff', t: '#b86bf0' }
const jelly = () =>
  letters(
    jellyColours,
    [
      '................',
      '.....kkkkkk.....',
      '...kkvvvvvvkk...',
      '..kvhhvvvvvvvk..',
      '..kvhvvvvvvvVk..',
      '.kvvvvvvvvvvVVk.',
      '.kvVVvvVVvvVVVk.',
      '.kkkkkkkkkkkkkk.',
      '..t.t..tt..t.t..',
      '..t..t.t.t.t.t..',
      '...t.t.t.t..t...',
      '...t..t..t..t...',
      '..t...t.t..t....',
      '..t..t...t.t....',
      '.....t......t...',
      '................',
    ],
    [
      '................',
      '................',
      '....kkkkkkkk....',
      '..kkvvvvvvvvkk..',
      '.kvvhhvvvvvvvvk.',
      '.kvhvvvvvvvvVVk.',
      '.kvVVvvVVvvVVVk.',
      '..kkkkkkkkkkkk..',
      '...t.t.tt.t.t...',
      '...t.t.t..t.t...',
      '....t.t.t.t.....',
      '....t.t..t.t....',
      '....t..t.t.t....',
      '.......t........',
      '................',
      '................',
    ],
    pad([
      '...kkkkkkkkkk...',
      '.kkhhhhhvvvvvkk.',
      'kvhvvvvvvvvvvvVk',
      'kvvvvvvvvvvvvVVk',
      'kVvVVvvVVvvVVvVk',
      '.kVVVVVVVVVVVVk.',
      '..kkkkkkkkkkkk..',
    ]),
    pad(['.kkkkkkkkkkkkkk.', 'khhhvvvvvvvvvvVk', 'kVVVVVVVVVVVVVVk', '.kkkkkkkkkkkkkk.']),
  )

const urchin = () =>
  strip(16, 2, (cell, x, y): Paint => {
    const across = x - 7.5
    const down = y - 10
    const far = Math.hypot(across, down)
    const spike = Math.cos(Math.atan2(down, across) * 9 + cell * 0.9)
    if (far < 4.6) return colour(across + down < -3 ? '#7f6bd9' : far > 3.6 ? '#171333' : '#37296e')
    return spike > 0.62 && far < 8.6 ? colour(far > 7 ? '#ff7da0' : '#1d1740') : clear
  })

const pearl = () =>
  strip(16, 4, (cell, x, y): Paint => {
    const across = x - 7.5
    const down = y - 7.5
    const far = Math.hypot(across, down)
    if (far > 5.4) return clear
    if (far > 4.4) return colour('#6b4a7a')
    const shine = Math.hypot(across + 1.6, down + 1.8) < 1.5
    const band = Math.abs(across - (cell - 1.5) * 2) < 0.8 && cell < 3
    if (shine) return colour('#ffffff')
    return band ? colour('#ffe3f1') : blend(colour('#fff3ea'), colour('#e8a7c0'), (across + down + 6) / 14)
  })

const page = () =>
  letters({ k: '#5b3a34', p: '#fff3d0', q: '#ead09a', i: '#5f7fa8', r: '#e2503f' }, [
    '................',
    '..kkkkkkkkk.....',
    '.kppppppppkk....',
    '.kpiiiippppqk...',
    '.kppppppppkkk...',
    '.kpiiiiiippppk..',
    '.kpppppppppppk..',
    '.kpiiiipiiippk..',
    '.kpppppppppppk..',
    '.kpiiiiiiippqk..',
    '.kppppppppprqk..',
    '.kpiiiipprrrqk..',
    '.kpppppppprqqk..',
    '.kqqqqqqqqqqqk..',
    '..kkkkkkkkkkk...',
    '................',
  ])

/** Wide pictures of planks and iron. */
const raft = () =>
  picture(48, 12, (x, y): Paint => {
    if (y < 5) {
      if (x === 0 || x === 47) return colour('#4a2c30')
      if (y === 0) return colour('#ffe0a0')
      if (y === 4) return colour('#5b3a34')
      return colour(x % 8 === 7 ? '#8a5638' : '#d39256')
    }
    const barrel = Math.abs((x % 16) - 7.5)
    const round = Math.hypot(barrel / 1.4, (y - 7) * 1.1)
    if (round > 4.6) return clear
    return colour(round > 3.7 ? '#4a2233' : y < 7 ? '#ff7f6b' : '#c94a55')
  })

const gate = () =>
  strip(16, 2, (cell, x, y): Paint => {
    const iron = cell ? ['#ffb454', '#fff0b8', '#7a3f2a'] : ['#4fc3d9', '#d6fbff', '#1f5b78']
    if (y % 8 === 0 || y % 8 === 1) return x < 1 || x > 14 ? clear : colour(iron[y % 8 ? 2 : 0]!)
    const bar = x % 5
    if (bar === 0) return clear
    return bar === 1 ? colour(iron[1]!) : bar === 2 ? colour(iron[0]!) : bar === 3 ? colour(iron[2]!) : clear
  })

export const creatures = {
  'crab-sheet': crab,
  'jelly-sheet': jelly,
  'urchin-sheet': urchin,
  'pearl-sheet': pearl,
  'page-picture': page,
  'raft-picture': raft,
  'gate-sheet': gate,
}
