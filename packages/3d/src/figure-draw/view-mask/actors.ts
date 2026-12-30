import { attachment } from '../../geometry/attachment.ts'

export const actors = attachment<object, { subject: number; head: number }>()
