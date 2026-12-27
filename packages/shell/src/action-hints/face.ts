// Which picture says Use and Next on this device (step 10a; Strategy: picked by device). Pure.
import type { ControlRow } from '../host/host.ts'
import { padPicture } from '../hints/pad-pictures.ts'

/** How a control is shown on a button: its pad picture, its key's cap, or its words where it has no picture. */
export type Face = { picture: string; word: string } | { cap: string } | { word: string }

/**
 * The `use` or `next` control's face for a pad or for keys, from its row on the Controls screen (after a remap too).
 * @param row - Control binding to display.
 * @param pad - Whether to use gamepad labels.
 */
export function faceOf(row: ControlRow | undefined, pad: boolean): Face {
  if (!row) return { word: '' }
  if (!pad) return { cap: row.key }
  const picture = padPicture(row.padInput)
  return picture ? { picture: picture.svg, word: picture.word } : { word: row.pad }
}
