import type { Place, PlaceId } from '../place.ts'
import { landing } from './landing.ts'
import { marsh } from './marsh.ts'
import { orchard } from './orchard.ts'
import { doll, room } from './rooms.ts'
import { under } from './under.ts'
import { washing } from './washing.ts'

export const places: readonly Place[] = [room, landing, marsh, washing, orchard, under, doll]
export const placeOf = (id: PlaceId) => places.findIndex((place) => place.id === id)
