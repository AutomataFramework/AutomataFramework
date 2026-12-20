import { getContext } from 'svelte'
import type { Host } from '../host/host.ts'
export type { Host }
export const getHost = () => getContext<Host>('host')
export * as classes from '../theme/classes.ts'
export { scrollBar as ScrollBar } from '../scroll-bar/scroll-bar.ts'
export { edgePoint2D, sidesFrom2D } from '../edge-pointer/edge-pointer.ts'
export { noticeRoom } from '../notice-room/room.ts'
export { faceOf } from '../hint-look/face.ts'
export type { ShellExtension, Show, HudPieceProps, TabProps, ScreenProps, OverlayProps } from '../host/extensions.ts'
