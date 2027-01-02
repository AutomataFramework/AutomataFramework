import { defineTools, type ToolModule } from '@automataframework/tools'
import { pictures } from './palette.ts'

const tools: ToolModule = { name: 'sample', builds: [pictures] }
export default tools
export const config = defineTools({ modules: [tools] })
