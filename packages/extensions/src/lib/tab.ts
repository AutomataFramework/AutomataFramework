import { z } from 'zod'
import { field } from '@automataframework/core'
export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
/** The fields that every tab of a select file has. */
export const tabFields = <Type extends string>(type: Type) => ({
  type: field(z.literal(type), { label: 'Type' }),
  id: field(id, { label: 'Id' }),
  label: field(z.string().min(1).optional(), { label: 'Name', control: 'words' }),
})
export const tab = (type: string, name = type) =>
  z.strictObject({ ...tabFields(type), [name]: field(id, { label: 'File', reference: name }) })
