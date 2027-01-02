import { replay } from './state.ts'
process.stdout.write(JSON.stringify(await replay(process.argv[2] === 'on')))
