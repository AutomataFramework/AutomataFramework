import { mount } from 'svelte'
import { writable } from 'svelte/store'
import { mapsUi } from '@automataframework/extensions/ui/maps'
import { pinMap, unpinMap, type MapFile } from '@automataframework/extensions/maps'
import type { PathsFile } from '@automataframework/extensions/paths'
import type { Vector2D, RuleMemory } from '@automataframework/core'
export function mountMap(target: Element, map: MapFile, paths: PathsFile, memory: RuleMemory) {
  const playerPosition = writable<Vector2D>({ x: 0, y: 0 })
  const host = {
    game: {
      depth: writable(1),
      file: (kind: string) => (kind === 'map' ? map : paths),
      memory: () => memory,
      command(name: string, params: Record<string, number>) {
        if (name === 'map.pin') pinMap(map, memory, { x: params.x!, y: params.y! })
        if (name === 'map.unpin') unpinMap(map, memory, params.slot!)
      },
    },
    parts: { markers: writable([]), playerPosition },
    drawnTick: writable(0),
    t: writable((key: string) => key),
    assetUrl: () =>
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Ccircle cx='10' cy='10' r='8' fill='%23ffb548'/%3E%3C/svg%3E",
  }
  mount(mapsUi.tabs!.map!, {
    target,
    context: new Map([['host', host]]),
    props: { tab: { map: map.id }, screen: { id: 'pack', type: 'pack', player: 0 } },
  })
  return playerPosition
}
