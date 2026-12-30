// Where everything in Quillbrook stands. The pictures, the walkable streets and the map are all made from this plan.
export const cell = 16
export const area = { columns: 32, rows: 36 }
export const world = { width: area.columns * 2 * cell, height: area.rows * cell }

type Block = { kind: string; column: number; row: number; columns: number; rows: number }
const block = (kind: string, column: number, row: number, columns = 1, rows = 1): Block => ({
  kind,
  column,
  row,
  columns,
  rows,
})

/** Buildings and street furniture, which nobody walks through. */
export const blocks: readonly Block[] = [
  block('hall', 2, 3, 9, 6),
  block('tower', 13, 2, 6, 8),
  block('bakery', 21, 3, 8, 6),
  block('fountain', 14, 16, 4, 3),
  block('clockmaker', 2, 20, 7, 6),
  block('inn', 22, 21, 8, 6),
  block('board', 11, 11, 2),
  ...[
    [1, 11],
    [28, 11],
    [2, 30],
    [7, 31],
    [13, 30],
    [18, 31],
    [28, 30],
    [11, 26],
    [20, 24],
  ].map(([column, row]) => block('tree', column!, row!)),
  block('warehouse', 35, 3, 8, 6),
  block('boathouse', 53, 3, 9, 7),
  block('cart', 46, 11, 4, 2),
  block('crates', 36, 17, 3, 2),
  block('barrel', 41, 20),
  block('tree', 51, 11),
  block('tree', 45, 5),
  block('tree', 48, 4),
]

export const lamps = [
  { id: 'lamp-1', column: 12, row: 14 },
  { id: 'lamp-2', column: 20, row: 14 },
  { id: 'lamp-3', column: 10, row: 22 },
  { id: 'lamp-4', column: 20, row: 28 },
  { id: 'lamp-5', column: 41, row: 13 },
  { id: 'lamp-6', column: 56, row: 14 },
  { id: 'lamp-7', column: 49, row: 19 },
] as const

/** Named cells that people walk to or stand on. A lamp has one under it. */
export const spots: Readonly<Record<string, readonly [number, number]>> = {
  start: [15, 14],
  meet: [17, 14],
  accused: [18, 15],
  square: [21, 18],
  'square-south': [21, 21],
  tower: [15, 10],
  gate: [29, 15],
  drink: [18, 19],
  bakery: [24, 10],
  clockmaker: [5, 27],
  pier: [45, 28],
  quay: [45, 20],
  stall: [51, 13],
  ...Object.fromEntries(lamps.map(({ id, column, row }) => [id, [column, row + 1] as const])),
}

/** The quay ends here. Below it only the pier can be walked. */
export const quayRow = 22
export const pier = { column: 44, columns: 3, rows: 9 }
const gateRows = new Set([15, 16])

function open(column: number, row: number) {
  const across = column % area.columns
  if (row < 3 || row >= area.rows - 2) return false
  if (column === 31 || column === 32) return gateRows.has(row)
  if (across === 0 || across === area.columns - 1) return false
  const wet = column > area.columns && row >= quayRow
  const onPier = column >= pier.column && column < pier.column + pier.columns && row < quayRow + pier.rows
  if (wet && !onPier) return false
  if (lamps.some((lamp) => lamp.column === column && lamp.row === row)) return false
  return !blocks.some(
    (one) => column >= one.column && column < one.column + one.columns && row >= one.row && row < one.row + one.rows,
  )
}

export const streets = Array.from({ length: area.rows }, (_, row) =>
  Array.from({ length: area.columns * 2 }, (__, column) => (open(column, row) ? '.' : '#')).join(''),
)
export const isOpen = (x: number, y: number) => streets[Math.floor(y / cell)]?.[Math.floor(x / cell)] === '.'
export const centre = (column: number, row: number) => ({ x: (column + 0.5) * cell, y: (row + 0.5) * cell })
export const spot = (id: string) => centre(...spots[id]!)

/** What a detective can look at, and what its hint says. The conversation about each is in content/town.json. */
export const sights = [
  { id: 'tower', x: 256, y: 160, reach: 30, label: 'look' },
  { id: 'board', x: 192, y: 188, reach: 26, label: 'read' },
  { id: 'fountain', x: 256, y: 288, reach: 46, label: 'look' },
  { id: 'crates', x: 600, y: 288, reach: 38, label: 'search' },
  { id: 'barrel', x: 664, y: 328, reach: 24, label: 'search' },
  { id: 'boathouse', x: 920, y: 160, reach: 32, label: 'look' },
] as const
