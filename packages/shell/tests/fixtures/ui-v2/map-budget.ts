import { createRuleMemory, type Marker, type Vector2D } from '@automataframework/core'
import { revealFog, type MapGeometryFile } from '../../../../extensions/src/entries/maps.ts'
import { flushSync, mount, unmount } from 'svelte'
import { fromStore, writable } from 'svelte/store'
import Drawing from '../../../../extensions/src/ui-map/drawing/Drawing.svelte'
import { floorPaths } from '../../../../extensions/src/ui-map/drawing/paths.ts'
import { mapPlan } from '../../../../extensions/src/ui-map/plan/plan.ts'

export async function measureMap(geometry: MapGeometryFile) {
  const floor = geometry.floors[0]!
  const target = document.createElement('div')
  target.style.cssText = 'position:absolute;width:320px;height:180px'
  document.body.append(target)
  const memory = createRuleMemory()
  const markers = writable<Marker[]>([])
  const playerPosition = writable<Vector2D>({ x: 0, y: 0 })
  const drawnTick = writable(0)
  const center = fromStore(playerPosition)
  const host = { parts: { markers, playerPosition }, drawnTick, game: { memory: () => memory } }
  const chart = { id: 'chart', kind: 'map', places: [], legend: [], fog: { mode: 'radius' as const, radius: 20 } }
  revealFog(chart, memory, geometry, { x: 0, y: 20 })
  const plan = mapPlan({ chart, [geometry.id]: geometry }, chart.id)
  const drawing = mount(Drawing, {
    target,
    context: new Map([['host', host]]),
    props: {
      plan,
      get center() {
        return center.current
      },
    },
  })
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  flushSync()
  const group = target.querySelector('g')!
  if (!group.querySelector('mask path')) throw Error('Expected a revealed radius mask')
  const observer = new MutationObserver(() => {})
  observer.observe(group, { attributes: true, childList: true, subtree: true })
  const builds: number[] = []
  const updates: number[] = []
  let tick = 0
  function advance() {
    const position2D = { x: tick % 50, y: 20 }
    playerPosition.set(position2D)
    markers.set([
      { kind: 'player', position2D },
      { kind: 'goal', position2D: { x: 80, y: 30 } },
    ])
    drawnTick.set(++tick)
  }
  for (let run = 0; run < 50; run++) {
    const fresh = { ...floor }
    const start = performance.now()
    const paths = floorPaths(fresh)
    builds.push(performance.now() - start)
    if (paths.length !== 5 || paths === floorPaths(floor)) throw Error('Expected a fresh five-path floor')
    // Batch short updates to measure below the browser clock resolution.
    const before = performance.now()
    for (let step = 0; step < 20; step++) flushSync(advance)
    updates.push((performance.now() - before) / 20)
  }
  const changes = observer.takeRecords()
  observer.disconnect()
  const transforms = changes.filter((change) => change.target === group && change.attributeName === 'transform')
  const markerCount = target.querySelectorAll('b').length
  void unmount(drawing)
  target.remove()
  return { builds, updates, transforms: transforms.length, unexpected: changes.length - transforms.length, markerCount }
}
