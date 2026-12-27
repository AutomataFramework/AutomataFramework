/** Identifies a platform for game export. */
export type ExportTargetId = 'web' | 'itch' | 'ruken' | 'wavedash' | 'desktop' | 'mobile' | (string & {})
/** Defines the services a game can request from its host. */
export type HostPort = {
  readonly id: ExportTargetId
  readonly can: HostAbilities
  readonly storage: HostStorage
  /** Gives a picture, clip or save file to the player. */
  deliver(file: Blob, name: string): Promise<DeliverResult>
  readonly screen: {
    readonly full: boolean
    setFull(full: boolean): Promise<boolean>
    readonly safeArea: { top: number; right: number; bottom: number; left: number }
    /** Resolves to false where the device refuses. The shell then shows its "Turn your device" card. */
    lockOrientation(way: 'landscape' | 'portrait' | 'any'): Promise<boolean>
    onChange(listener: () => void): () => void
  }
  readonly lifecycle: {
    onPause(listener: () => void): () => void
    onResume(listener: () => void): () => void
    /** Absent where a page cannot close itself. The menu then hides Quit. */
    quit?(): Promise<void>
  }
  /** `strength` is from 0 to 1. A device with only on and off shortens the pulse in its place. */
  haptic(pulse: { strength: number; milliseconds: number }): void
  readonly store?: HostStore
  ready(): Promise<void>
}
/** Lists capabilities advertised by a host. */
export type HostAbilities = {
  readonly fullscreen: boolean
  readonly saveFiles: 'device' | 'handoff' | 'none'
  readonly haptics: boolean
  readonly externalLinks: boolean
  readonly purchases: boolean
}
/** Describes storage available through the host. */
export type HostStorage = {
  /** Reads everything before the first frame. */
  open(gameId: string): Promise<ReadonlyMap<string, string>>
  write(key: string, value: string | null): void
  /** Resolves when every earlier write is safe. */
  flush(): Promise<void>
}
/** Reports delivery to a device, handoff or refusal. */
export type DeliverResult = { how: 'device' | 'handoff' } | { how: 'refused'; reason: string }
/** Lists owned items, initiates purchases and reports ownership changes. */
export type HostStore = {
  owned(): Promise<readonly string[]>
  buy(item: string): Promise<'bought' | 'cancelled' | 'failed'>
  onChange(listener: (owned: readonly string[]) => void): () => void
}
