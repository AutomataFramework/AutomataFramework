import { hashText } from '../lib/hash-json.ts'

/** `uid://` and 13 letters and digits. It names one file for as long as the file lives. */
export type ResourceUID = string & { readonly brand: 'resourceUid' }

/**
 * The uid that a file gets when it is first given one. Pure: one kind and one id give one uid on every machine.
 * @param kind - Resource kind.
 * @param id - Resource identifier.
 */
export function firstUid(kind: string, id: string): ResourceUID {
  return ('uid://' +
    hashText(kind + '/' + id)
      .toString(32)
      .padStart(13, '0')) as ResourceUID
}

/**
 * A free uid for a new file or a copy: `firstUid`, or the next one of a fixed series when that is taken. Pure.
 * @param taken - UIDs already in use.
 * @param kind - Resource kind.
 * @param id - Resource identifier.
 */
export function newUid(taken: ReadonlySet<ResourceUID>, kind: string, id: string): ResourceUID {
  let uid = firstUid(kind, id)
  for (let turn = 2; taken.has(uid); turn++) uid = firstUid(kind, id + '/' + turn)
  return uid
}
