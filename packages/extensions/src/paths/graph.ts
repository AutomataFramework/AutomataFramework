import type { Vector2D } from '@automataframework/core'
import type { Neighbours } from './search.ts'

/** Describes connected places for route planning. */
export type Graph = {
  places: { id: string; position2D: Vector2D }[]
  edges: { from: number; to: number; cost: number; blocker?: string; oneWay?: true }[]
}

/**
 * Builds a neighbour lookup that respects closed graph links.
 * @param graph - Route graph.
 * @param closed - Tests whether a blocker is closed.
 */
export function graphNeighbours(graph: Graph, closed: (blocker: string) => boolean): Neighbours {
  return prepareGraph(graph)(closed)
}

export function prepareGraph(graph: Graph): (closed: (blocker: string) => boolean) => Neighbours {
  const outgoing = graph.places.map((): Graph['edges'] => [])
  const valid = (place: number) => Number.isInteger(place) && place >= 0 && place < graph.places.length
  for (const edge of graph.edges) {
    if (!valid(edge.from) || !valid(edge.to)) throw new Error('Both ends of a graph edge must be valid place indices.')
    if (!Number.isSafeInteger(edge.cost) || edge.cost < 1)
      throw new Error('An edge cost must be a whole number of 1 or more.')
    outgoing[edge.from]!.push(edge)
    if (!edge.oneWay && edge.to !== edge.from) outgoing[edge.to]!.push(edge)
  }
  return (closed) => (place, visit) => {
    for (const edge of outgoing[place] ?? []) {
      if (edge.blocker !== undefined && closed(edge.blocker)) continue
      visit(edge.from === place ? edge.to : edge.from, edge.cost)
    }
  }
}
