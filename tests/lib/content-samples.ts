// Extra valid files for kinds with few examples in the repository.
const position2D = { x: 8, y: 0 }
const icon = 'coin'
const animation = (clip: string) => ({
  parameters: {},
  layers: [{ id: 'body', start: 'ready', states: [{ id: 'ready', clip, speed: 2 }], transitions: [] }],
})
const samples = {
  assetSettings: { budget: { triangles: 1200 } },
  animation2D: animation('sprint'),
  animation3D: animation('bow'),
  physics2D: { pixelsPerMetre: 24, gravity2D: { x: 0, y: 180 }, layers: ['world', 'coins'] },
  messages: { play: 'Play', coins: [{ match: { 'count=one': 'One coin', 'count=other': '{count} coins' } }] },
  messageNotes: { texts: { open: { context: 'Open, as a verb, on a door' }, coins: { plurals: 'count' } } },
  online: { sameBrowser: true, server: 'wss://example.org' },
  select: {
    tabs: [
      { items: 'pack', type: 'inventory', id: 'pack' },
      { type: 'stats', id: 'stats', stats: 'counts', label: 'stats' },
    ],
    wheel: { items: 'pack', play: 'slow', speed: 50 },
  },
  goals: {
    goals: [
      { words: 'reach', id: 'reach', optional: false },
      { id: 'leave', words: 'leave', needs: ['reach'] },
    ],
  },
  items: {
    kinds: [{ label: 'tools', id: 'tool' }],
    items: [{ id: 'axe', name: 'axe', icon, kind: 'tool', stack: 1, use: { spends: true } }],
  },
  skills: { points: 'points', nodes: [{ id: 'run', name: 'run', icon, cost: 1, at: { row: 0, column: 0 } }] },
  stats: { counts: [{ label: 'coins', id: 'coins', item: 'coin' }], achievements: [{ name: 'first', id: 'first' }] },
  found: { groups: [{ id: 'notes', label: 'notes' }], things: [{ id: 'one', group: 'notes', name: 'one', icon }] },
  tips: { tips: [{ words: 'talk', id: 'talk', action: 'use' }] },
  difficulty: {
    default: 'easy',
    levels: [
      { name: 'easy', id: 'easy' },
      { id: 'hard', name: 'hard' },
    ],
  },
  places: {
    doors: [{ id: 'east', to: 'hall', arrive: 'west', position2D }],
    checkpoints: [{ position2D, id: 'start' }],
    signs: [{ id: 'sign', words: 'hello', repeat: 'always', position2D }],
  },
}

/** A valid file of a kind, by the kind's name. */
export const contentSamples: Readonly<Record<string, unknown>> = Object.fromEntries(
  Object.entries(samples).map(([kind, file]) => [
    kind,
    kind === 'messages' ? file : { ...file, kind, id: kind === 'messageNotes' ? 'notes' : 'one', format: 1 },
  ]),
)
