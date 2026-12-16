// A count of pictures on the HUD (step 10a, criterion 12): how many there are, how many in all, and how it is drawn.
// Pure; the chip draws it (`Hud.svelte`) and reads it aloud (`chip.ts`).
import { clamp } from '@automataframework/core'

/** How many there are and, with the item's `of`, how many in all. */
export type Count = { have: number; most: number | undefined }
/** Up to 5 in all, the pictures filled and the outlines; past that, one picture (filled while any) and the number. */
export type CountLook = { filled: number; empty: number } | { picture: 'filled' | 'empty'; number: number }

/** The most pictures drawn side by side; past it a chip shows one and the number. */
const mostPictures = 5

const whole = (text: string | undefined): number => Math.max(0, Math.floor(Number(text) || 0))

/** A count's value as the HUD reads it from the state: "2", or "2/3" with `of`; never past `of` nor under 0. */
export function countOf(value: string): Count {
  const [have, most] = value.split('/')
  if (most === undefined) return { have: whole(have), most: undefined }
  const all = whole(most)
  return { have: clamp(whole(have), 0, all), most: all }
}

/** How a count is drawn: that many filled and the rest as outlines, or one picture and the number past 5 in all. */
export function countLook({ have, most }: Count): CountLook {
  const all = most ?? have
  if (all > mostPictures) return { picture: have > 0 ? 'filled' : 'empty', number: have }
  return { filled: have, empty: all - have }
}
