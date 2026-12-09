/** An on-screen control where it is drawn: its middle and its radius, in pixels. */
export type Spot = { x: number; y: number; radius: number }

/**
 * The control a finger at `point` means, by its place in `controls`, or undefined for none: the control whose edge is
 * nearest, if the finger is in its ring (half its width past its edge), as a phone's keyboard hears a key a little past
 * where it is drawn. Inside a drawn control its edge is behind the finger, so a drawn control beats any ring. A tie
 * goes to the control listed first.
 */
export function controlMeant(point: [number, number], controls: Spot[]): number | undefined {
  const edges = controls.map((spot) => Math.hypot(point[0] - spot.x, point[1] - spot.y) - spot.radius)
  let meant: number | undefined
  edges.forEach((edge, at) => {
    const ring = controls[at]?.radius ?? 0
    if (edge <= ring && (meant === undefined || edge < (edges[meant] ?? Infinity))) meant = at
  })
  return meant
}
