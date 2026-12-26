// A format 1 file of each kind that gained ids, and the ids that reading it forward gives.
const flag = { type: 'flag', name: 'ready', value: true }
const give = { type: 'addItem', name: 'key' }
const position2D = { x: 0, y: 0 }
const position3D = { x: 0, y: 0, z: 0 }
const size3D = { x: 1, y: 1, z: 1 }
const box = { shape: 'box', size3D }
/** For each kind, the lists of a format 1 file, and the ids that reading it forward gives, by path. */
export const older: Record<string, [file: object, ids: Record<string, string>]> = {
  controls: [
    { actions: [{ id: 'use', label: 'use', kind: 'button', keys: [], pad: [] }], players: [{}, {}] },
    { 'players.1': 'player-2' },
  ],
  rules: [
    // oxlint-disable-next-line no-thenable -- a rule's action list
    { rules: [{ id: 'open', trigger: 'use', when: [flag], then: [give, give] }] },
    { 'rules.0.when.0': 'condition-1', 'rules.0.then.1': 'action-2' },
  ],
  screen: [
    {
      items: [
        { type: 'text', words: 'hello' },
        {
          type: 'section',
          id: 'more',
          label: 'more',
          items: [
            { type: 'button', id: 'play', label: 'play', does: 'resume' },
            { type: 'list', from: 'controls' },
          ],
        },
      ],
    },
    { 'items.0': 'text-1', 'items.1': 'more', 'items.1.items.1': 'list-2' },
  ],
  hud: [{ items: [{ type: 'text', shows: 'game.score', label: 'score', where: 'top' }] }, { 'items.0': 'text-1' }],
  credits: [{ lines: [{ role: 'music', names: ['ada'] }] }, { 'lines.0': 'line-1' }],
  brain: [
    {
      dayTicks: 240,
      near: { steps: 3, stepSize: 1 },
      schedule: [{ from: 0, want: 'rest' }],
      wants: [
        {
          id: 'rest',
          score: 0,
          adds: [{ add: 5, when: [flag] }],
          tree: {
            type: 'sequence',
            children: [
              { type: 'action', name: 'stay' },
              { type: 'condition', when: [flag] },
            ],
          },
        },
      ],
    },
    {
      'schedule.0': 'entry-1',
      'wants.0.adds.0': 'add-1',
      'wants.0.adds.0.when.0': 'condition-1',
      'wants.0.tree': 'root-1',
      'wants.0.tree.children.1': 'condition-2',
      'wants.0.tree.children.1.when.0': 'condition-1',
    },
  ],
  map: [
    {
      paths: 'roads',
      legend: [{ id: 'door', label: 'doors', icon: 'door' }],
      places: [
        {
          id: 'gate',
          name: 'gate',
          legend: 'door',
          position2D,
          reach: 5,
          travel: { to: 'hall', arrive: 'west', when: [flag] },
        },
      ],
    },
    { 'places.0.travel.when.0': 'condition-1' },
  ],
  paths: [
    { graph: { places: [{ id: 'home', position2D }], edges: [{ from: 'home', to: 'home', cost: 1 }] } },
    { 'graph.edges.0': 'edge-1' },
  ],
  dialogue: [
    {
      cards: [
        {
          id: 'hello',
          when: [flag],
          // oxlint-disable-next-line no-thenable -- a rule's action list
          lines: [{ words: 'hi', then: [give], choices: [{ words: 'yes' }, { words: 'no', when: [flag] }] }],
        },
      ],
    },
    {
      'cards.0.when.0': 'condition-1',
      'cards.0.lines.0': 'line-1',
      'cards.0.lines.0.then.0': 'action-1',
      'cards.0.lines.0.choices.1': 'choice-2',
      'cards.0.lines.0.choices.1.when.0': 'condition-1',
    },
  ],
  sequence: [
    {
      steps: [
        { type: 'wait', ticks: 2 },
        {
          type: 'together',
          steps: [
            // oxlint-disable-next-line no-thenable -- a rule's action list
            { type: 'run', then: [give] },
            { type: 'waitFor', when: [flag] },
          ],
        },
      ],
    },
    {
      'steps.0': 'step-1',
      'steps.1.lanes.1.steps.0': 'step-2',
      'steps.1.lanes.0.steps.0.then.0': 'action-1',
      'steps.1.lanes.1.steps.0.when.0': 'condition-1',
    },
  ],
  shop: [
    {
      name: 'smith',
      items: 'pack',
      money: 'coin',
      when: [flag],
      sells: [{ item: 'axe', price: 2 }],
      buys: [{ item: 'ore', price: 1 }],
    },
    { 'when.0': 'condition-1', 'sells.0': 'sale-1', 'buys.0': 'purchase-1' },
  ],
  recipes: [
    {
      name: 'forge',
      items: 'pack',
      when: [flag],
      recipes: [{ id: 'axe', makes: { item: 'axe', count: 1 }, from: [{ item: 'ore', count: 2 }] }],
    },
    { 'when.0': 'condition-1', 'recipes.0.from.0': 'part-1' },
  ],
  scene3D: [
    {
      prefabs: { crate: { objects: [{ id: 'lid', components: { body3D: { type: 'fixed', shapes: [box, box] } } }] } },
      objects: [
        { id: 'floor', components: { body3D: { type: 'fixed', shapes: [box] } } },
        {
          id: 'one',
          prefab: 'crate',
          overrides: { lid: { components: { body3D: { type: 'fixed', shapes: [box] } } } },
        },
      ],
    },
    {
      'prefabs.crate.objects.0.components.body3D.shapes.1': 'shape-2',
      'objects.0.components.body3D.shapes.0': 'shape-1',
      'objects.1.overrides.lid.components.body3D.shapes.0': 'shape-1',
    },
  ],
  figure3D: [{ model: 'body', clips: [{ name: 'wave', clip: 'Wave' }] }, { 'clips.0': 'clip-1' }],
  environment3D: [
    {
      pieces: { bench: { model: 'bench', collider: [box] } },
      sectors: [
        { id: 'quay', floor: 'stone', position3D, size3D, travel: { to: 'hall', arrive: 'west', when: [flag] } },
      ],
      portals: [],
    },
    { 'pieces.bench.collider.0': 'collider-1', 'sectors.0.travel.when.0': 'condition-1' },
  ],
}
