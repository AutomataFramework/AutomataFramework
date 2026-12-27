import { getContext } from 'svelte'
import type { Host } from '../host/host.ts'
export type { Host }
/** Retrieves the shell host from Svelte context. */
export const getHost = () => getContext<Host>('host')
export * as classes from '../theme/classes.ts'
export { scrollBar as ScrollBar } from '../dialogs/scroll-bar.ts'
export { edgePoint2D, sidesFrom2D } from '../touch-layout/edge-pointer.ts'
export { noticeRoom } from '../dialogs/room.ts'
export { faceOf } from '../action-hints/face.ts'
export type { ShellExtension, Show, HudPieceProps, TabProps, ScreenProps, OverlayProps } from '../host/extensions.ts'
