import type { Committed, Conflict, ContentFiles, Sha256, Transaction } from '../edits/types.ts'
import type { ContentPath } from '../fields/field.ts'
import type { Json } from '../lib/json.ts'

/** Exposes synchronisation operations to project clients. */
export type SyncPort = {
  open(project: string, since?: number): Promise<SyncSnapshot>
  submit(transaction: Transaction): Promise<SubmitResult>
  subscribe(listener: (event: SyncEvent) => void): () => void
  history(range: { from: number; to: number }): Promise<readonly Committed[]>
  reconcile(request: ReconcileRequest): Promise<ReconcileResult>
  missingBlobs(hashes: readonly Sha256[]): Promise<readonly Sha256[]>
  readBlob(hash: Sha256): Promise<Uint8Array>
  writeBlob(hash: Sha256, bytes: Uint8Array): Promise<void>
  present?(data: Json): void
  close(): Promise<void>
}
/** Captures synchronised project state at a revision. */
export type SyncSnapshot = {
  revision: number
  files: ContentFiles
  since?: readonly Committed[] | 'tooOld'
}
/** Reports acceptance or refusal of a submitted transaction. */
export type SubmitResult =
  | { ok: true; revision: number }
  | { ok: false; revision: number; conflicts: readonly Conflict[]; newer: readonly Committed[] }
/** Describes a change reported to sync subscribers. */
export type SyncEvent =
  | { type: 'committed'; committed: Committed }
  | { type: 'connection'; state: 'open' | 'retrying' | 'closed' }
  | { type: 'presence'; people: readonly { id: string; name: string; selected?: ContentPath; data?: Json }[] }

/** Identifies a revision by number and content hash. */
export type SyncMark = {
  readonly revision: number
  readonly contentHash: string
  readonly open?: readonly { readonly file: string; readonly commit: string; readonly contentHash: string }[]
}
/** Supplies the client's revision, base files and local edits for reconciliation. */
export type ReconcileRequest = {
  readonly mark: SyncMark
  readonly baseFiles: ContentFiles
  readonly openBaseFiles?: ContentFiles
  readonly files: ContentFiles
  readonly commit?: string
  readonly resolutions?: Readonly<Record<string, 'git' | 'log' | { readonly merged: Json }>>
}
/** Reports the result of reconciling a client with the server. */
export type ReconcileResult =
  | {
      ok: true
      accepted: readonly string[]
      conflicts: readonly { file: string; conflicts: readonly Conflict[] }[]
      mark: SyncMark
    }
  | { ok: false; reason: 'wrong-base'; files?: readonly string[] }
  | { ok: false; reason: 'missing-blobs'; blobs: readonly Sha256[] }
