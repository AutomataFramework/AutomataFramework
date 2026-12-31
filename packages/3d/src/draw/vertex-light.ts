import { attachment } from '../geometry/attachment.ts'
import type { DrawList } from './list.ts'

export const vertexLightRequested = attachment<DrawList, boolean>()
