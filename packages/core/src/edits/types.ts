import type { ContentPath } from '../fields/field.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import type { Json } from '../lib/json.ts'

/** One change to one content file (Command). It carries what was there before, so undo needs no history. */
export type AtomicOp =
  /** A missing `from` means the key was absent. A missing `to` removes the key. */
  | { op: 'set'; file: string; path: ContentPath; from?: Json; to?: Json }
  /** `path` names the list. `after` is the id of the item before it, or null for the front. */
  | { op: 'insert'; file: string; path: ContentPath; value: Json; after: string | null }
  /** `path` ends with `{ id }`. The item is found by that id and never by its place. */
  | { op: 'remove'; file: string; path: ContentPath; value: Json; after: string | null }
  /** `path` names the list. `from` and `to` are the ids of the item before it. */
  | { op: 'move'; file: string; path: ContentPath; id: string; from: string | null; to: string | null }
  /** `path` names a long list of numbers, such as one block of tiles. */
  | { op: 'setCells'; file: string; path: ContentPath; cells: readonly { index: number; from: number; to: number }[] }
  | { op: 'createFile'; file: string; value: Json }
  | { op: 'deleteFile'; file: string; value: Json }
  | { op: 'renameFile'; file: string; to: string }

/** Represents a SHA-256 content digest. */
export type Sha256 = string & { readonly brand: 'sha256' }

/** Ops that happen together or not at all. */
export type Transaction = {
  readonly id: string
  /** The revision the author had when making it. */
  readonly base: number
  readonly author: string
  readonly label: string
  /** Transactions made for one request share a group, so they can be accepted or reverted together. */
  readonly group?: { readonly id: string; readonly label: string }
  readonly ops: readonly AtomicOp[]
  /** Blobs that must exist before this transaction is accepted. */
  readonly blobs?: readonly Sha256[]
}
/** Describes a transaction accepted into the edit history. */
export type Committed = { revision: number; time: string; transaction: Transaction }

/** Reports competing changes to the same content. */
export type Conflict = {
  /** Which op of the transaction, from 0. */
  readonly index: number
  readonly reason:
    | 'stale-value'
    | 'missing-target'
    | 'missing-neighbour'
    | 'duplicate-id'
    | 'missing-file'
    | 'file-exists'
    | 'missing-blob'
    | 'too-large'
    | 'invalid-result'
  readonly file: string
  readonly path: ContentPath
  readonly expected?: Json
  readonly found?: Json
  readonly problems?: readonly ContentProblem[]
}

/** From a file's key (`contentKey`) to its value. */
export type ContentFiles = ReadonlyMap<string, Json>
/** Describes why a proposed edit was refused. */
export type Refused = { ok: false; conflicts: readonly Conflict[] }
/** Records canonical operations and the result of applying them. */
export type Applied =
  /** `ops` is what was really done, in canonical form. A log stores these, because their undo is exact. */
  { ok: true; files: ContentFiles; changed: readonly string[]; ops: readonly AtomicOp[] } | Refused

/** The work of one request that waits for a person, in `.automata/held/<id>.json`. */
export type HeldBatch = {
  format: 1
  /** The same as `group.id`. */
  id: string
  label: string
  author: string
  made: string
  /** In order. Not in the log yet. */
  transactions: readonly Transaction[]
}
